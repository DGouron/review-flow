import type {
  ActionElement,
  DelegatedEvent,
  DelegatedListener,
} from '@/frontend/shared/foundation/domSeam.js';
import type { ShellClassList, ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { FakeDelegatedEvent, nodeInsideAction } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

class FakeClassList implements ShellClassList {
  constructor(private readonly owner: { className: string }) {}

  private tokens(): string[] {
    return this.owner.className.split(/\s+/).filter(Boolean);
  }

  private write(tokens: string[]): void {
    this.owner.className = tokens.join(' ');
  }

  add(...tokens: string[]): void {
    const current = this.tokens();
    this.write([...current, ...tokens.filter((token) => !current.includes(token))]);
  }

  remove(...tokens: string[]): void {
    this.write(this.tokens().filter((token) => !tokens.includes(token)));
  }

  toggle(token: string, force?: boolean): boolean {
    const shouldHave = force ?? !this.contains(token);
    if (shouldHave) this.add(token);
    else this.remove(token);
    return shouldHave;
  }

  contains(token: string): boolean {
    return this.tokens().includes(token);
  }
}

export class FakeKeyboardEvent extends FakeDelegatedEvent {
  constructor(
    type: string,
    readonly key: string,
  ) {
    super(type, null);
  }
}

/** A node whose `closest(selector)` answers for every selector of `containers`, and `[data-action]` when `dataset` is given. */
export function nodeWithin(
  containers: readonly string[],
  dataset: Record<string, string> | null = null,
): unknown {
  const actionElement: ActionElement | null = dataset ? { dataset: { ...dataset } } : null;
  return {
    closest: (selector: string) => {
      if (selector === '[data-action]') return actionElement;
      return containers.includes(selector) ? { selector } : null;
    },
  };
}

/** Node-friendly stand-in for a stable page element (button, popover, footer slot, `<body>`, `<html>`). */
export class FakeShellElement implements ShellElement {
  innerHTML = '';
  hidden = false;
  textContent: string | null = '';
  className: string;
  readonly classList: ShellClassList = new FakeClassList(this);
  readonly dataset: { [key: string]: string | undefined } = {};
  readonly styles = new Map<string, string>();
  readonly style = {
    setProperty: (property: string, value: string): void => {
      this.styles.set(property, value);
    },
  };
  private readonly attributes = new Map<string, string>();
  private readonly listeners = new Map<string, Set<DelegatedListener>>();

  constructor(className = '') {
    this.className = className;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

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

  dispatchEvent(event: DelegatedEvent): void {
    for (const listener of Array.from(this.listeners.get(event.type) ?? [])) listener(event);
  }

  dispatch(type: string, target: unknown): FakeDelegatedEvent {
    const event = new FakeDelegatedEvent(type, target);
    this.dispatchEvent(event);
    return event;
  }

  clickAction(action: string, dataset: Record<string, string> = {}): FakeDelegatedEvent {
    return this.dispatch('click', nodeInsideAction({ ...dataset, action }));
  }

  /** Clicks a node sitting inside the `containers` selectors, optionally inside a `data-action` element. */
  clickWithin(
    containers: readonly string[],
    dataset: Record<string, string> | null = null,
  ): FakeDelegatedEvent {
    return this.dispatch('click', nodeWithin(containers, dataset));
  }

  pressKey(key: string): FakeKeyboardEvent {
    const event = new FakeKeyboardEvent('keydown', key);
    this.dispatchEvent(event);
    return event;
  }
}
