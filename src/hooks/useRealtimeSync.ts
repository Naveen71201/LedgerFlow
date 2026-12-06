import { useCallback, useEffect, useRef, useState } from 'react';

export interface RealtimeNotification {
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export function useRealtimeSync(
  uid: string | undefined,
  onBankConnected?: (connection: Record<string, unknown>) => void,
  onSyncEvent?: (event: RealtimeNotification) => void
) {
  const [wsConnected, setWsConnected] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);

  const onBankConnectedRef = useRef(onBankConnected);
  const onSyncEventRef = useRef(onSyncEvent);
  onBankConnectedRef.current = onBankConnected;
  onSyncEventRef.current = onSyncEvent;

  useEffect(() => {
    if (!uid) {
      setWsConnected(false);
      return;
    }

    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws?uid=${encodeURIComponent(uid)}`;
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        attemptsRef.current = 0;
        setWsConnected(true);
        ws.send(JSON.stringify({ type: 'auth:subscribe', uid }));
      };

      ws.onmessage = (msgEvent) => {
        try {
          const data = JSON.parse(msgEvent.data as string) as RealtimeNotification;
          if (data.type === 'sync:started') {
            setSyncing(true);
          } else if (data.type === 'sync:completed') {
            setSyncing(false);
            if (typeof data.payload?.syncedAt === 'string') {
              setLastSyncAt(data.payload.syncedAt);
            } else {
              setLastSyncAt(data.timestamp);
            }
          } else if (data.type === 'bank:connected' && data.payload?.connection) {
            onBankConnectedRef.current?.(data.payload.connection as Record<string, unknown>);
          }
          onSyncEventRef.current?.(data);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setWsConnected(false);
        const delay = Math.min(1000 * 2 ** attemptsRef.current, 15000);
        attemptsRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [uid]);

  // Listen for OAuth2 popup completion via postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      const sameOrigin = origin === window.location.origin;
      const trustedHost = origin.endsWith('.run.app') || origin.includes('localhost');
      if (!sameOrigin && !trustedHost) {
        return;
      }
      if (event.data?.type === 'BANK_OAUTH_SUCCESS' && event.data?.connection) {
        onBankConnectedRef.current?.(event.data.connection as Record<string, unknown>);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const triggerSync = useCallback(
    async (accountId?: string) => {
      if (!uid) return null;
      setSyncing(true);
      try {
        const res = await fetch('/api/bank/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, accountId }),
        });
        if (!res.ok) {
          throw new Error('Failed to trigger real-time sync.');
        }
        const json = (await res.json()) as { syncedAt: string };
        setLastSyncAt(json.syncedAt);
        return json.syncedAt;
      } finally {
        setSyncing(false);
      }
    },
    [uid]
  );

  return {
    wsConnected,
    syncing,
    lastSyncAt,
    triggerSync,
  };
}
