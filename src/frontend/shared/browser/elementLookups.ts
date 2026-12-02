import type { ElementLookup, FieldLookup } from '@/frontend/shared/shell/elementLookup.js';

/** Looks the elements up inside `container` at call time (the region may have been re-rendered). */
export function elementsWithin(container: ParentNode): ElementLookup {
  return (selector) =>
    [...container.querySelectorAll(selector)].filter((node) => node instanceof HTMLElement);
}

/** Looks the inputs, selects and text areas up inside `container` at call time. */
export function fieldsWithin(container: ParentNode): FieldLookup {
  return (selector) =>
    [...container.querySelectorAll(selector)].filter(
      (node) =>
        node instanceof HTMLInputElement ||
        node instanceof HTMLSelectElement ||
        node instanceof HTMLTextAreaElement,
    );
}
