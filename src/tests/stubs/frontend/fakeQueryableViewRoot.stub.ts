import type {
  QueryableRoot,
  ToggleableElement,
} from '@/frontend/shared/foundation/elementQuerySeam.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

export class FakeToggleableElement implements ToggleableElement {
  readonly classes = new Set<string>();
  private readonly attributes = new Map<string, string>();
  readonly classList = {
    toggle: (token: string, force?: boolean): boolean => {
      const present = force ?? !this.classes.has(token);
      if (present) this.classes.add(token);
      else this.classes.delete(token);
      return present;
    },
  };

  constructor(attributes: Record<string, string>, classes: readonly string[] = []) {
    for (const [name, value] of Object.entries(attributes)) this.attributes.set(name, value);
    for (const token of classes) this.classes.add(token);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
}

/** A `FakeViewRoot` whose `querySelectorAll` answers the elements a test placed under a selector. */
export class FakeQueryableViewRoot extends FakeViewRoot implements QueryableRoot {
  private readonly elementsBySelector = new Map<string, FakeToggleableElement[]>();

  place(selector: string, elements: FakeToggleableElement[]): void {
    this.elementsBySelector.set(selector, elements);
  }

  querySelectorAll(selectors: string): FakeToggleableElement[] {
    return this.elementsBySelector.get(selectors) ?? [];
  }
}
