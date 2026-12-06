# LedgerFlow API & System Architecture

This document provides an engineering overview of LedgerFlow for contributor onboarding, covering the Express API surface, OAuth2 PKCE bank-sync lifecycle, WebSocket real-time transport, and Firestore data isolation model.

## 1. Modular Directory Layout

```text
├── server.ts                      # Express HTTP server + Vite middleware + WS upgrade
├── server/
│   ├── types.ts                   # Shared server interfaces
│   ├── oauth.ts                   # OAuth2 PKCE state store, URL builder, token exchange
│   ├── ws.ts                      # Per-user WebSocket registry and event broadcaster
│   └── statementParser.ts         # CSV bank statement parser & category matcher
├── src/
│   ├── types/finance.ts           # Domain types synchronized with firebase-blueprint.json
│   ├── lib/
│   │   ├── firebase.ts            # Firebase Auth + Firestore init & structured error handler
│   │   └── formatters.ts          # Intl currency, date, and ID helpers
│   ├── hooks/
│   │   ├── useFinanceData.ts      # Real-time Firestore listeners, mutations & alert rules
│   │   ├── useRealtimeSync.ts     # WebSocket auto-reconnect & OAuth2 popup listener
│   │   ├── usePWAInstall.ts       # Cross-platform install prompt hook
│   │   └── useOnlineStatus.ts     # Navigator online/offline listener
│   └── components/
│       ├── charts/                # Accessible SVG visualizations + data table toggles
│       ├── modals/                # Transaction entry dialog
│       └── views/                 # Modular route panels (Overview, Accounts, Ledger, etc.)
├── firebase-blueprint.json        # Entity & Firestore path intermediate representation
├── firestore.rules                # Deployed Eight-Pillar Firestore security rules
└── firestore.rules.test.ts        # Adversarial security regression test cases
```

## 2. REST API Endpoints

### `GET /api/health`
Returns server readiness, OAuth2 configuration boolean, and active WebSocket counts.
- **Response `200 OK`**:
  ```json
  {
    "status": "ok",
    "timestamp": "2026-12-06T15:00:00.000Z",
    "oauthConfigured": true,
    "realtime": { "totalUsers": 1, "totalSockets": 2 }
  }
  ```

### `GET /api/oauth/bank/status?uid=<uid>`
Checks whether Open Banking OAuth2 credentials are configured on the server and returns the exact callback URI to register with the provider.
- **Response `200 OK`**:
  ```json
  {
    "configured": false,
    "redirectUri": "https://your-app.run.app/auth/bank/callback",
    "scope": "accounts:read transactions:read balances:read",
    "connections": []
  }
  ```

### `GET /api/oauth/bank/url?uid=<uid>&institution=<name>`
Generates a cryptographic `state` token and PKCE `code_verifier` / `code_challenge` (`S256`, 10-minute TTL) and builds the external OAuth2 provider authorization URL.
- **Response `200 OK`**: `{ "configured": true, "url": "https://...", "state": "...", "redirectUri": "..." }`
- **Errors**: `400` if `uid` is missing or invalid.

### `GET /auth/bank/callback` (and `/auth/bank/callback/`)
OAuth2 redirect target invoked by the external banking provider inside the popup window:
1. Validates `state` against the server-side TTL store (blocks CSRF).
2. Exchanges `code` + `code_verifier` + `BANK_OAUTH_CLIENT_SECRET` at `BANK_OAUTH_TOKEN_URL` strictly server-side.
3. Broadcasts `bank:connected` via WebSocket to the user's active sessions.
4. Returns a lightweight HTML page that calls `window.opener.postMessage({ type: 'BANK_OAUTH_SUCCESS', connection }, '*')` and closes the popup.

### `POST /api/bank/sync`
Triggers an on-demand sync event for a user's connected accounts and broadcasts `sync:started` and `sync:completed` over WebSocket.
- **Body**: `{ "uid": "<uid>", "accountId": "<optional>", "connectionId": "<optional>" }`
- **Response `200 OK`**: `{ "ok": true, "syncedAt": "...", "deliveredSockets": 1 }`

### `POST /api/webhooks/bank-events`
Receives real-time push webhooks from an Open Banking provider.
- **Security**: Verifies `X-Webhook-Signature` using `crypto.timingSafeEqual` HMAC-SHA256 against `process.env.BANK_WEBHOOK_SECRET`.
- **Body**: `{ "uid": "<uid>", "event": "transaction.posted", "data": { ... } }`
- **Response `200 OK`**: `{ "received": true, "deliveredSockets": 1 }`

### `POST /api/bank/parse-statement`
Parses uploaded CSV bank statements (up to 900KB / 500 rows per batch), normalizes ISO dates and signed amounts, and recommends custom categories.
- **Body**: `{ "csvContent": "Date,Merchant,Amount\n2026-12-01,Whole Foods,-84.20" }`
- **Response `200 OK`**: `{ "rows": [...], "count": 1 }`

## 3. Real-Time WebSocket Protocol (`/ws`)

1. Client connects to `wss://<host>/ws?uid=<uid>` (or sends `{ "type": "auth:subscribe", "uid": "<uid>" }`).
2. Server registers the socket under `Map<uid, Set<WebSocket>>` and responds with `ws:connected`.
3. Subsequent events broadcast as JSON frames:
   - `sync:started` — Sync job initiated
   - `sync:completed` — Account balances and feeds updated
   - `bank:connected` — New OAuth2 institution linked
   - `transaction:incoming` — Webhook or cross-device transaction pushed
   - `alert:triggered` — Automated savings or budget threshold notification

## 4. Database & Security Model

Data is stored per verified user inside Cloud Firestore under `/users/{userId}/...` with subcollections `accounts`, `categories`, `transactions`, `goals`, `alerts`, and `alertRules`. All writes require `request.auth.token.email_verified == true`, strict field allowlists (`hasOnly`), bounded string lengths, server timestamps (`request.time`), and referential integrity checks (`exists()` on parent `accounts`).
