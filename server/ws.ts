import { WebSocket, WebSocketServer } from 'ws';
import type { IncomingMessage } from 'node:http';
import type { Server } from 'node:http';
import type { RealtimeEvent } from './types.ts';

const userSockets = new Map<string, Set<WebSocket>>();

export function attachWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const url = new URL(req.url || '/', `http://${host}`);
      if (url.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      // Ignore malformed upgrade URL
    }
  });

  wss.on('connection', (socket: WebSocket, req: IncomingMessage) => {
    let subscribedUid = '';

    try {
      const host = req.headers.host || 'localhost:3000';
      const url = new URL(req.url || '/ws', `http://${host}`);
      const uidParam = url.searchParams.get('uid');
      if (uidParam && /^[a-zA-Z0-9_\-]{1,128}$/.test(uidParam)) {
        subscribedUid = uidParam;
        registerSocket(subscribedUid, socket);
        sendEvent(socket, {
          type: 'ws:connected',
          uid: subscribedUid,
          payload: { activeConnections: userSockets.get(subscribedUid)?.size ?? 1 },
          timestamp: new Date().toISOString(),
        });
      }
    } catch {
      // Ignore malformed query string; wait for subscribe message
    }

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; uid?: string };
        if (msg.type === 'auth:subscribe' && typeof msg.uid === 'string' && /^[a-zA-Z0-9_\-]{1,128}$/.test(msg.uid)) {
          if (subscribedUid && subscribedUid !== msg.uid) {
            unregisterSocket(subscribedUid, socket);
          }
          subscribedUid = msg.uid;
          registerSocket(subscribedUid, socket);
          sendEvent(socket, {
            type: 'ws:connected',
            uid: subscribedUid,
            payload: { activeConnections: userSockets.get(subscribedUid)?.size ?? 1 },
            timestamp: new Date().toISOString(),
          });
        } else if (msg.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        }
      } catch {
        // Ignore invalid JSON payloads
      }
    });

    socket.on('close', () => {
      if (subscribedUid) {
        unregisterSocket(subscribedUid, socket);
      }
    });
  });

  return wss;
}

function registerSocket(uid: string, socket: WebSocket): void {
  let set = userSockets.get(uid);
  if (!set) {
    set = new Set<WebSocket>();
    userSockets.set(uid, set);
  }
  set.add(socket);
}

function unregisterSocket(uid: string, socket: WebSocket): void {
  const set = userSockets.get(uid);
  if (!set) return;
  set.delete(socket);
  if (set.size === 0) {
    userSockets.delete(uid);
  }
}

function sendEvent(socket: WebSocket, event: RealtimeEvent): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(event));
  }
}

export function broadcastToUser(uid: string, event: Omit<RealtimeEvent, 'uid' | 'timestamp'>): number {
  const set = userSockets.get(uid);
  if (!set || set.size === 0) return 0;

  const fullEvent: RealtimeEvent = {
    type: event.type,
    uid,
    payload: event.payload,
    timestamp: new Date().toISOString(),
  };

  let delivered = 0;
  for (const socket of set) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(fullEvent));
      delivered += 1;
    }
  }
  return delivered;
}

export function getRealtimeStats(): { totalUsers: number; totalSockets: number } {
  let totalSockets = 0;
  for (const set of userSockets.values()) {
    totalSockets += set.size;
  }
  return {
    totalUsers: userSockets.size,
    totalSockets,
  };
}
