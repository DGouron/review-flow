import type {
  ActionElement,
  DelegatedEvent,
  DelegatedListener,
  ViewRoot,
} from '@/frontend/shared/foundation/domSeam.js';

export class FakeDelegatedEvent implements DelegatedEvent {
  defaultPrevented = false;

  constructor(
    readonly type: string,
    readonly target: unknown,
  ) {}

  preventDefault(): void {
    this.defaultPrevented = true;
  }
}

/** A node nested in an element carrying `data-action`: `closest('[data-action]')` answers that element. */
export function nodeInsideAction(dataset: Record<string, string>): unknown {
  const actionElement: ActionElement = { dataset: { ...dataset } };
  return {
    closest: (selector: string) => (selector === '[data-action]' ? actionElement : null),
  };
}

export function nodeOutsideAnyAction(): unknown {
  return { closest: () => null };
}

/** Node-friendly stand-in for the element a controller mounts on. */
export class FakeViewRoot implements ViewRoot {
  innerHTML = '';
  private readonly listeners = new Map<string, Set<DelegatedListener>>();

  addEventListener(type: string, listener: DelegatedListener): void {
    const listenersOfType = this.listeners.get(type) ?? new Set<DelegatedListener>();
    listenersOfType.add(listener);
    this.listeners.set(type, listenersOfType);
  }

  removeEventListener(type: string, listener: DelegatedListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }

  dispatch(type: string, target: unknown): FakeDelegatedEvent {
    const event = new FakeDelegatedEvent(type, target);
    for (const listener of this.listeners.get(type) ?? []) listener(event);
    return event;
  }

  clickAction(action: string, dataset: Record<string, string> = {}): FakeDelegatedEvent {
    return this.dispatch('click', nodeInsideAction({ ...dataset, action }));
  }
}
