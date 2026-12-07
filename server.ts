import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import {
  createBankAuthorizationUrl,
  exchangeBankAuthorizationCode,
  getBankOAuthConfig,
  listUserConnections,
  markConnectionSynced,
} from './server/oauth.ts';
import { parseBankStatementCsv } from './server/statementParser.ts';
import { attachWebSocketServer, broadcastToUser, getRealtimeStats } from './server/ws.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function isValidUid(uid: unknown): uid is string {
  return typeof uid === 'string' && /^[a-zA-Z0-9_\-]{1,128}$/.test(uid);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health & system capability endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    const oauth = getBankOAuthConfig();
    const realtime = getRealtimeStats();
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      oauthConfigured: oauth.configured,
      realtime,
    });
  });

  // Android Digital Asset Links for Trusted Web Activity (TWA) APK verification
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const fingerprint = process.env.ANDROID_SHA256_FINGERPRINT?.trim();
    if (!fingerprint) {
      res.json([]);
      return;
    }
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'app.ledgerflow.twa',
          sha256_cert_fingerprints: [fingerprint],
        },
      },
    ]);
  });

  // OAuth2 configuration status & callback URI discovery
  app.get('/api/oauth/bank/status', (req: Request, res: Response) => {
    const uid = req.query.uid;
    const cfg = getBankOAuthConfig();
    res.json({
      configured: cfg.configured,
      redirectUri: cfg.redirectUri,
      scope: cfg.scope,
      connections: isValidUid(uid) ? listUserConnections(uid) : [],
    });
  });

  // Generate OAuth2 PKCE Authorization URL
  app.get('/api/oauth/bank/url', (req: Request, res: Response) => {
    const uid = req.query.uid;
    const institution = typeof req.query.institution === 'string' ? req.query.institution.slice(0, 80) : '';

    if (!isValidUid(uid)) {
      res.status(400).json({ error: 'Valid authenticated user identifier (uid) is required.' });
      return;
    }

    const result = createBankAuthorizationUrl(uid, institution);
    res.json(result);
  });

  // OAuth2 Callback Handler (supports trailing slash variations)
  const handleOAuthCallback = async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

    if (oauthError) {
      res.status(400).send(`
        <!doctype html>
        <html lang="en">
          <body style="font-family: system-ui, sans-serif; padding: 2rem; background: #090D16; color: #F8FAFC;">
            <h2>Bank Connection Cancelled</h2>
            <p>${escapeHtml(oauthError)}</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'BANK_OAUTH_ERROR', error: ${JSON.stringify(oauthError)} }, '*');
                window.close();
              }
            </script>
          </body>
        </html>
      `);
      return;
    }

    if (!code || !state) {
      res.status(400).send('Missing OAuth2 authorization code or state parameter.');
      return;
    }

    try {
      const { uid, connection } = await exchangeBankAuthorizationCode(code, state);
      broadcastToUser(uid, {
        type: 'bank:connected',
        payload: { connection },
      });

      res.send(`
        <!doctype html>
        <html lang="en">
          <body style="font-family: system-ui, sans-serif; padding: 2rem; background: #090D16; color: #F8FAFC;">
            <h2>Bank Account Connected</h2>
            <p>Authorization complete. Returning to LedgerFlow...</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({
                  type: 'BANK_OAUTH_SUCCESS',
                  connection: ${JSON.stringify(connection)}
                }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
          </body>
        </html>
      `);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'OAuth2 exchange failed.';
      res.status(500).send(`
        <!doctype html>
        <html lang="en">
          <body style="font-family: system-ui, sans-serif; padding: 2rem; background: #090D16; color: #F8FAFC;">
            <h2>Authorization Error</h2>
            <p>${escapeHtml(message)}</p>
          </body>
        </html>
      `);
    }
  };

  app.get('/auth/bank/callback', handleOAuthCallback);
  app.get('/auth/bank/callback/', handleOAuthCallback);

  // Trigger real-time account sync and broadcast over WebSocket
  app.post('/api/bank/sync', (req: Request, res: Response) => {
    const { uid, accountId, connectionId } = (req.body ?? {}) as {
      uid?: unknown;
      accountId?: unknown;
      connectionId?: unknown;
    };

    if (!isValidUid(uid)) {
      res.status(400).json({ error: 'Valid user identifier (uid) is required.' });
      return;
    }

    broadcastToUser(uid, {
      type: 'sync:started',
      payload: {
        accountId: typeof accountId === 'string' ? accountId : 'all',
      },
    });

    const syncedAt = markConnectionSynced(
      uid,
      typeof connectionId === 'string' ? connectionId : undefined
    );

    const delivered = broadcastToUser(uid, {
      type: 'sync:completed',
      payload: {
        accountId: typeof accountId === 'string' ? accountId : 'all',
        syncedAt,
      },
    });

    res.json({
      ok: true,
      syncedAt,
      deliveredSockets: delivered,
    });
  });

  // Real-time ledger event broadcast (for cross-device sync notifications)
  app.post('/api/realtime/publish', (req: Request, res: Response) => {
    const { uid, eventType, payload } = (req.body ?? {}) as {
      uid?: unknown;
      eventType?: unknown;
      payload?: unknown;
    };

    if (!isValidUid(uid)) {
      res.status(400).json({ error: 'Valid uid is required.' });
      return;
    }

    const allowedEvents = new Set([
      'transaction:incoming',
      'alert:triggered',
      'sync:completed',
    ]);

    if (typeof eventType !== 'string' || !allowedEvents.has(eventType)) {
      res.status(400).json({ error: 'Unsupported realtime eventType.' });
      return;
    }

    const safePayload = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
    const delivered = broadcastToUser(uid, {
      type: eventType as 'transaction:incoming' | 'alert:triggered' | 'sync:completed',
      payload: safePayload,
    });

    res.json({ ok: true, deliveredSockets: delivered });
  });

  // Signed webhook endpoint for external Open Banking push events
  app.post('/api/webhooks/bank-events', (req: Request, res: Response) => {
    const secret = process.env.BANK_WEBHOOK_SECRET?.trim();
    if (!secret) {
      res.status(503).json({ error: 'Webhook verification secret (BANK_WEBHOOK_SECRET) is not configured.' });
      return;
    }

    const signature = req.header('x-webhook-signature') || '';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body ?? {}))
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const { uid, event, data } = (req.body ?? {}) as {
      uid?: unknown;
      event?: unknown;
      data?: Record<string, unknown>;
    };

    if (!isValidUid(uid) || typeof event !== 'string') {
      res.status(400).json({ error: 'Webhook payload requires valid uid and event.' });
      return;
    }

    const delivered = broadcastToUser(uid, {
      type: 'transaction:incoming',
      payload: { event, data: data ?? {} },
    });

    res.json({ received: true, deliveredSockets: delivered });
  });

  // Parse and normalize CSV bank statement uploads on the server
  app.post('/api/bank/parse-statement', (req: Request, res: Response) => {
    const { csvContent } = (req.body ?? {}) as { csvContent?: unknown };
    if (typeof csvContent !== 'string' || csvContent.trim().length === 0) {
      res.status(400).json({ error: 'Non-empty csvContent string is required.' });
      return;
    }
    if (csvContent.length > 900_000) {
      res.status(413).json({ error: 'Statement file exceeds 900KB limit.' });
      return;
    }

    try {
      const rows = parseBankStatementCsv(csvContent);
      res.json({ rows, count: rows.length });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to parse CSV statement.';
      res.status(400).json({ error: message });
    }
  });

  const server = http.createServer(app);
  attachWebSocketServer(server);

  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    if (disableHmr) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.type('application/javascript').send(`
export function createHotContext() {
  return {
    accept() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(id) { return id; }
export function updateStyle(id, css) {
  let el = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (!el) {
    el = document.createElement('style');
    el.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(el);
  }
  el.textContent = css;
}
export function removeStyle(id) {
  const el = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (el) el.remove();
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: disableHmr ? false : { server },
        hmr: disableHmr ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LedgerFlow server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LedgerFlow server:', err);
  process.exit(1);
});
