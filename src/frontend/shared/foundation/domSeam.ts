/**
 * The narrow slice of the DOM that controllers rely on. Real elements satisfy these shapes
 * structurally; tests use Node-friendly fakes, so controllers run without a DOM library.
 */
export type DelegatedEvent = {
  readonly type: string;
  readonly target: unknown;
  preventDefault(): void;
};

export type DelegatedListener = (event: DelegatedEvent) => void;

export interface ActionRoot {
  addEventListener(type: string, listener: DelegatedListener): void;
  removeEventListener(type: string, listener: DelegatedListener): void;
}

export type ActionElement = {
  readonly dataset: { readonly [key: string]: string | undefined };
};

export interface ViewTarget {
  innerHTML: string;
}

export interface ViewRoot extends ViewTarget, ActionRoot {}
