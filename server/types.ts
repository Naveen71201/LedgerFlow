export interface OAuthStateRecord {
  uid: string;
  institution: string;
  codeVerifier: string;
  redirectUri: string;
  createdAt: number;
}

export interface ServerBankConnection {
  connectionId: string;
  uid: string;
  institutionName: string;
  provider: 'oauth2';
  scope: string;
  connectedAt: string;
  lastSyncedAt: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface RealtimeEvent {
  type:
    | 'ws:connected'
    | 'sync:started'
    | 'sync:completed'
    | 'bank:connected'
    | 'transaction:incoming'
    | 'alert:triggered';
  uid: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface ParsedStatementRow {
  date: string;
  merchant: string;
  description: string;
  amount: number;
  type: 'expense' | 'income' | 'transfer';
  suggestedCategory: string;
}
