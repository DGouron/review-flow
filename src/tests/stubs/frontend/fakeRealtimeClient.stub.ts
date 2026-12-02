import type {
  RealtimeClient,
  RealtimeConnectionState,
  RealtimeMessage,
  Unsubscribe,
} from '@/frontend/shared/foundation/realtimeClient.js';

/** In-memory realtime connection: the test pushes server messages with `emit`. */
export class FakeRealtimeClient implements RealtimeClient {
  connectCalls = 0;
  private readonly subscribers = new Map<string, Set<(message: RealtimeMessage) => void>>();
  private readonly connectionListeners = new Set<(state: RealtimeConnectionState) => void>();

  connect(): void {
    this.connectCalls += 1;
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

  emit(message: RealtimeMessage): void {
    for (const listener of this.subscribers.get(message.type) ?? []) listener(message);
  }

  changeConnection(state: RealtimeConnectionState): void {
    for (const listener of this.connectionListeners) listener(state);
  }

  subscriberCount(type: string): number {
    return this.subscribers.get(type)?.size ?? 0;
  }
}
