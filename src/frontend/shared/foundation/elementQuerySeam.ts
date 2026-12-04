/**
 * Extends the DOM seam (`domSeam.ts`) for controllers that update rendered elements in place
 * (class and ARIA state) instead of re-rendering them, so focus stays where the reader put it.
 * Real elements satisfy these shapes structurally.
 */
export interface ToggleableElement {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  readonly classList: { toggle(token: string, force?: boolean): boolean };
}

export interface QueryableRoot {
  querySelectorAll(selectors: string): Iterable<ToggleableElement>;
}
