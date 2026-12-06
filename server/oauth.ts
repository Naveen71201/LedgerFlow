import crypto from 'node:crypto';
import type { OAuthStateRecord, ServerBankConnection } from './types.ts';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const pendingStates = new Map<string, OAuthStateRecord>();
const connectionVault = new Map<string, ServerBankConnection[]>();

export function getAppBaseUrl(): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getBankOAuthConfig() {
  const clientId = process.env.BANK_OAUTH_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.BANK_OAUTH_CLIENT_SECRET?.trim() || '';
  const authorizeUrl = process.env.BANK_OAUTH_AUTHORIZE_URL?.trim() || '';
  const tokenUrl = process.env.BANK_OAUTH_TOKEN_URL?.trim() || '';
  const scope = process.env.BANK_OAUTH_SCOPE?.trim() || 'accounts:read transactions:read balances:read';
  const redirectUri = `${getAppBaseUrl()}/auth/bank/callback`;

  const configured = Boolean(clientId && clientSecret && authorizeUrl && tokenUrl);

  return {
    configured,
    clientId,
    authorizeUrl,
    tokenUrl,
    scope,
    redirectUri,
  };
}

function purgeExpiredStates(): void {
  const now = Date.now();
  for (const [stateKey, record] of pendingStates.entries()) {
    if (now - record.createdAt > STATE_TTL_MS) {
      pendingStates.delete(stateKey);
    }
  }
}

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function createBankAuthorizationUrl(uid: string, institution: string): {
  configured: boolean;
  url: string | null;
  state: string;
  redirectUri: string;
} {
  purgeExpiredStates();
  const cfg = getBankOAuthConfig();
  const state = toBase64Url(crypto.randomBytes(24));
  const codeVerifier = toBase64Url(crypto.randomBytes(32));
  const codeChallenge = toBase64Url(crypto.createHash('sha256').update(codeVerifier).digest());

  pendingStates.set(state, {
    uid,
    institution,
    codeVerifier,
    redirectUri: cfg.redirectUri,
    createdAt: Date.now(),
  });

  if (!cfg.configured) {
    return {
      configured: false,
      url: null,
      state,
      redirectUri: cfg.redirectUri,
    };
  }

  const authUrl = new URL(cfg.authorizeUrl);
  authUrl.searchParams.set('client_id', cfg.clientId);
  authUrl.searchParams.set('redirect_uri', cfg.redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', cfg.scope);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  if (institution) {
    authUrl.searchParams.set('institution_hint', institution);
  }

  return {
    configured: true,
    url: authUrl.toString(),
    state,
    redirectUri: cfg.redirectUri,
  };
}

export async function exchangeBankAuthorizationCode(
  code: string,
  state: string
): Promise<{
  uid: string;
  connection: Omit<ServerBankConnection, 'accessToken' | 'refreshToken'>;
}> {
  purgeExpiredStates();
  const stateRecord = pendingStates.get(state);
  if (!stateRecord) {
    throw new Error('Invalid or expired OAuth2 state parameter.');
  }
  pendingStates.delete(state);

  const cfg = getBankOAuthConfig();
  const clientSecret = process.env.BANK_OAUTH_CLIENT_SECRET?.trim() || '';
  if (!cfg.configured || !clientSecret) {
    throw new Error('Bank OAuth2 provider environment variables are not configured.');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: stateRecord.redirectUri,
    client_id: cfg.clientId,
    client_secret: clientSecret,
    code_verifier: stateRecord.codeVerifier,
  });

  const tokenRes = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(`Token exchange failed (${tokenRes.status}): ${errText.slice(0, 200)}`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };

  if (!tokenJson.access_token) {
    throw new Error('OAuth2 token response omitted access_token.');
  }

  const nowIso = new Date().toISOString();
  const connection: ServerBankConnection = {
    connectionId: `conn_${crypto.randomBytes(8).toString('hex')}`,
    uid: stateRecord.uid,
    institutionName: stateRecord.institution || 'Connected Bank',
    provider: 'oauth2',
    scope: tokenJson.scope || cfg.scope,
    connectedAt: nowIso,
    lastSyncedAt: nowIso,
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token,
    expiresAt: tokenJson.expires_in ? Date.now() + tokenJson.expires_in * 1000 : undefined,
  };

  const existing = connectionVault.get(stateRecord.uid) ?? [];
  existing.push(connection);
  connectionVault.set(stateRecord.uid, existing);

  return {
    uid: stateRecord.uid,
    connection: {
      connectionId: connection.connectionId,
      uid: connection.uid,
      institutionName: connection.institutionName,
      provider: connection.provider,
      scope: connection.scope,
      connectedAt: connection.connectedAt,
      lastSyncedAt: connection.lastSyncedAt,
      expiresAt: connection.expiresAt,
    },
  };
}

export function listUserConnections(uid: string): Array<Omit<ServerBankConnection, 'accessToken' | 'refreshToken'>> {
  const list = connectionVault.get(uid) ?? [];
  return list.map(({ accessToken: _a, refreshToken: _r, ...safe }) => safe);
}

export function markConnectionSynced(uid: string, connectionId?: string): string {
  const nowIso = new Date().toISOString();
  const list = connectionVault.get(uid) ?? [];
  for (const conn of list) {
    if (!connectionId || conn.connectionId === connectionId) {
      conn.lastSyncedAt = nowIso;
    }
  }
  return nowIso;
}
