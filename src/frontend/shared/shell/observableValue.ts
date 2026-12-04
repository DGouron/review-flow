import type { Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';

export type Listener<Value> = (value: Value) => void;

/** Read side of a piece of page state: its current value and its changes. */
export interface ReadableValue<Value> {
  current(): Value;
  subscribe(listener: Listener<Value>): Unsubscribe;
}

/** Page state owned by the composition root; every `set` notifies, even with an equal value. */
export class ObservableValue<Value> implements ReadableValue<Value> {
  private readonly listeners = new Set<Listener<Value>>();

  constructor(private value: Value) {}

  current(): Value {
    return this.value;
  }

  set(value: Value): void {
    this.value = value;
    for (const listener of Array.from(this.listeners)) listener(value);
  }

  subscribe(listener: Listener<Value>): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

/** One-shot requests between views that never import each other (e.g. "open the tribunal on this PR"). */
export class IntentChannel<Payload> {
  private readonly listeners = new Set<Listener<Payload>>();

  request(payload: Payload): void {
    for (const listener of Array.from(this.listeners)) listener(payload);
  }

  subscribe(listener: Listener<Payload>): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
