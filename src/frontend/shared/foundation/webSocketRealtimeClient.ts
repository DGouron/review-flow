import type {
  RealtimeClient,
  RealtimeConnectionState,
  RealtimeMessage,
  Unsubscribe,
} from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';

export const MAX_RECONNECT_ATTEMPTS = 10;
export const RECONNECT_DELAY_MILLISECONDS = 3000;
export const PING_INTERVAL_MILLISECONDS = 30000;

export type SocketHandlers = {
  onOpen(): void;
  onMessage(data: string): void;
  onClose(): void;
};

export interface RealtimeSocket {
  isOpen(): boolean;
  send(data: string): void;
}

export type SocketOpener = (url: string, handlers: SocketHandlers) => RealtimeSocket;

export type WebSocketRealtimeClientDependencies = {
  url: string;
  openSocket: SocketOpener;
  scheduler: Scheduler;
};

function parseMessage(data: string): RealtimeMessage | null {
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed !== 'object' || parsed === null) return null;
    if (!('type' in parsed) || typeof parsed.type !== 'string') return null;
    return { ...parsed, type: parsed.type };
  } catch {
    return null;
  }
}

/** Same lifecycle as the legacy `connectWebSocket` (index.html): retry 3 s after a close, 10 times max. */
export class WebSocketRealtimeClient implements RealtimeClient {
  private socket: RealtimeSocket | null = null;
  private reconnectAttempts = 0;
  private pingStarted = false;
  private readonly subscribers = new Map<string, Set<(message: RealtimeMessage) => void>>();
  private readonly connectionListeners = new Set<(state: RealtimeConnectionState) => void>();

  constructor(private readonly dependencies: WebSocketRealtimeClientDependencies) {}

  connect(): void {
    if (this.socket?.isOpen()) return;
    this.startPing();
    this.notifyConnection('connecting');
    try {
      this.socket = this.dependencies.openSocket(this.dependencies.url, {
        onOpen: () => this.handleOpen(),
        onMessage: (data) => this.dispatch(data),
        onClose: () => this.handleClose(),
      });
    } catch {
      this.socket = null;
      this.notifyConnection('closed');
    }
  }

  subscribe(type: string, listener: (message: RealtimeMessage) => void): Unsubscribe {
    const listeners = this.subscribers.get(type) ?? new Set();
    listeners.add(listener);
    this.subscribers.set(type, listeners);
    return () => listeners.delete(listener);
  }

  onConnectionChange(listener: (state: RealtimeConnectionState) => void): Unsubscribe {
    this.connectionListeners.add(listener);
    return () => this.connectionListeners.delete(listener);
  }

  private handleOpen(): void {
    this.reconnectAttempts = 0;
    this.notifyConnection('open');
  }

  private handleClose(): void {
    this.socket = null;
    this.notifyConnection('closed');
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) return;
    this.reconnectAttempts += 1;
    this.dependencies.scheduler.after(RECONNECT_DELAY_MILLISECONDS, () => this.connect());
  }

  private dispatch(data: string): void {
    const message = parseMessage(data);
    if (!message) return;
    for (const listener of this.subscribers.get(message.type) ?? []) listener(message);
  }

  private startPing(): void {
    if (this.pingStarted) return;
    this.pingStarted = true;
    this.dependencies.scheduler.every(PING_INTERVAL_MILLISECONDS, () => {
      if (this.socket?.isOpen()) this.socket.send(JSON.stringify({ type: 'ping' }));
    });
  }

  private notifyConnection(state: RealtimeConnectionState): void {
    for (const listener of this.connectionListeners) listener(state);
  }
}
