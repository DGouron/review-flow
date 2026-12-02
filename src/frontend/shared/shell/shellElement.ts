import type { DelegatedEvent, ViewRoot } from '@/frontend/shared/foundation/domSeam.js';

export type ShellClassList = {
  add(...tokens: string[]): void;
  remove(...tokens: string[]): void;
  toggle(token: string, force?: boolean): boolean;
  contains(token: string): boolean;
};

/**
 * Widening of the foundation `ViewRoot` for the shell: the stable elements of the page frame
 * (buttons, popovers, notices, footer) whose attributes, classes and visibility the shell drives
 * without replacing them, so focus and listeners survive. Real elements satisfy it structurally.
 */
export interface ShellElement extends ViewRoot {
  hidden: boolean;
  textContent: string | null;
  className: string;
  readonly classList: ShellClassList;
  readonly dataset: { [key: string]: string | undefined };
  readonly style: { setProperty(property: string, value: string): void };
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
}

/** `null` when the event target is not an element (no `closest`), like legacy `instanceof Element`. */
export function targetMatchesWithin(target: unknown, selector: string): boolean | null {
  if (typeof target !== 'object' || target === null) return null;
  if (!('closest' in target) || typeof target.closest !== 'function') return null;
  const match: unknown = target.closest(selector);
  return match !== null && match !== undefined;
}

export function keyOf(event: DelegatedEvent): string | null {
  return 'key' in event && typeof event.key === 'string' ? event.key : null;
}
