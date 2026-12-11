import WebSocket from 'ws';

export type PetEventName = 'typing' | 'confused' | 'celebrate' | 'sleep' | 'active';

export interface PetEventPayload {
  type: 'event';
  event: PetEventName;
  meta?: {
    source?: string;
    errorCount?: number;
    detail?: string;
  };
  timestamp: number;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected';

const MIN_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 15_000;

export class CodePalWsClient {
  private socket: WebSocket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private backoffMs = MIN_BACKOFF_MS;
  private enabled = true;
  private disposed = false;
  private state: ConnectionState = 'disconnected';
  private port: number;

  constructor(
    port: number,
    private readonly onStateChange: (state: ConnectionState) => void
  ) {
    this.port = port;
  }

  get connectionState(): ConnectionState {
    return this.state;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearReconnect();
      this.closeSocket();
      this.setState('disconnected');
    } else {
      this.backoffMs = MIN_BACKOFF_MS;
      this.connect();
    }
  }

  setPort(port: number): void {
    if (this.port === port) return;
    this.port = port;
    this.reconnectNow();
  }

  reconnectNow(): void {
    if (this.disposed || !this.enabled) return;
    this.clearReconnect();
    this.closeSocket();
    this.backoffMs = MIN_BACKOFF_MS;
    this.connect();
  }

  connect(): void {
    if (this.disposed || !this.enabled) return;
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.setState('connecting');
    const url = `ws://127.0.0.1:${this.port}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url, { handshakeTimeout: 3000 });
    } catch {
      this.setState('disconnected');
      this.scheduleReconnect();
      return;
    }

    this.socket = ws;

    ws.on('open', () => {
      if (this.socket !== ws) return;
      this.backoffMs = MIN_BACKOFF_MS;
      this.setState('connected');
    });

    ws.on('close', () => {
      if (this.socket !== ws) return;
      this.socket = null;
      this.setState('disconnected');
      this.scheduleReconnect();
    });

    ws.on('error', () => {
      // Expected when CodePal Desktop is closed; close event will schedule silent reconnect
      if (this.socket === ws && ws.readyState !== WebSocket.CLOSED) {
        ws.terminate();
      }
    });
  }

  sendEvent(event: PetEventName, meta?: PetEventPayload['meta']): void {
    if (!this.enabled || !this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    const payload: PetEventPayload = {
      type: 'event',
      event,
      meta,
      timestamp: Date.now(),
    };
    try {
      this.socket.send(JSON.stringify(payload));
    } catch {
      // Ignore transient send errors; reconnect loop will recover
    }
  }

  dispose(): void {
    this.disposed = true;
    this.clearReconnect();
    this.closeSocket();
    this.setState('disconnected');
  }

  private setState(next: ConnectionState): void {
    if (this.state === next) return;
    this.state = next;
    this.onStateChange(next);
  }

  private scheduleReconnect(): void {
    if (this.disposed || !this.enabled || this.reconnectTimer) return;
    const delay = this.backoffMs;
    this.backoffMs = Math.min(MAX_BACKOFF_MS, Math.round(this.backoffMs * 1.6));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeSocket(): void {
    if (this.socket) {
      const ws = this.socket;
      this.socket = null;
      ws.removeAllListeners();
      try {
        ws.close();
      } catch {
        ws.terminate();
      }
    }
  }
}
