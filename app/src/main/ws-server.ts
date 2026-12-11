import { EventEmitter } from 'events';
import { WebSocket, WebSocketServer } from 'ws';
import { WS_HOST, WS_PORT } from '../shared/constants';
import { VSCodeBridgeMessage, VSCodeEventType } from '../shared/types';

const VALID_EVENTS = new Set<VSCodeEventType>([
  'typing',
  'confused',
  'celebrate',
  'sleep',
  'active',
]);

interface TrackedSocket extends WebSocket {
  isAlive?: boolean;
}

export class VSCodeBridgeServer extends EventEmitter {
  private wss: WebSocketServer | null = null;
  private readonly clients = new Set<TrackedSocket>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(private readonly port = WS_PORT) {
    super();
  }

  start(): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({
      host: WS_HOST,
      port: this.port,
    });

    this.wss.on('listening', () => {
      console.log(`[CodePal WS] Listening on ws://${WS_HOST}:${this.port}`);
    });

    this.wss.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[CodePal WS] Port ${this.port} is already in use.`);
      } else {
        console.error('[CodePal WS] Server error:', err.message);
      }
    });

    this.wss.on('connection', (socket: TrackedSocket) => {
      socket.isAlive = true;
      this.clients.add(socket);
      this.emit('clients-changed', this.clients.size);

      if (socket.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify({
            type: 'hello',
            app: 'CodePal Desktop',
            version: '1.0.0',
            timestamp: Date.now(),
          })
        );
      }

      socket.on('pong', () => {
        socket.isAlive = true;
      });

      socket.on('message', (raw) => {
        this.handleIncoming(raw.toString('utf8'));
      });

      const cleanup = () => {
        if (this.clients.delete(socket)) {
          this.emit('clients-changed', this.clients.size);
        }
      };

      socket.on('close', cleanup);
      socket.on('error', cleanup);
    });

    // Periodic ping/pong heartbeat to evict dead connections
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (client.isAlive === false) {
          client.terminate();
          this.clients.delete(client);
          this.emit('clients-changed', this.clients.size);
          continue;
        }
        client.isAlive = false;
        client.ping();
      }
    }, 30_000);
  }

  getClientCount(): number {
    return this.clients.size;
  }

  stop(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const client of this.clients) {
      client.close(1001, 'CodePal shutting down');
    }
    this.clients.clear();
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }

  private handleIncoming(raw: string): void {
    try {
      const parsed = JSON.parse(raw) as Partial<VSCodeBridgeMessage>;
      if (
        parsed.type === 'event' &&
        typeof parsed.event === 'string' &&
        VALID_EVENTS.has(parsed.event as VSCodeEventType)
      ) {
        const message: VSCodeBridgeMessage = {
          type: 'event',
          event: parsed.event as VSCodeEventType,
          meta: parsed.meta,
          timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : Date.now(),
        };
        this.emit('vscode-event', message);
      }
    } catch {
      // Ignore malformed payloads
    }
  }
}
