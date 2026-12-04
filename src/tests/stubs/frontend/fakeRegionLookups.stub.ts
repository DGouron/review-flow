import type { DelegatedEvent } from '@/frontend/shared/foundation/domSeam.js';
import type {
  ElementLookup,
  FieldLookup,
  ValueField,
} from '@/frontend/shared/shell/elementLookup.js';
import type { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { nodeInsideAction } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

export class FakeFormField implements ValueField {
  constructor(public value = '') {}
}

/** The elements and fields a test placed under a selector, as a rendered region would answer them. */
export class FakeRegionLookups {
  private readonly elementsBySelector = new Map<string, FakeShellElement[]>();
  private readonly fieldsBySelector = new Map<string, ValueField[]>();

  readonly elements: ElementLookup = (selector) => this.elementsBySelector.get(selector) ?? [];
  readonly fields: FieldLookup = (selector) => this.fieldsBySelector.get(selector) ?? [];

  placeElements(selector: string, ...elements: FakeShellElement[]): this {
    this.elementsBySelector.set(selector, elements);
    return this;
  }

  placeFields(selector: string, ...fields: ValueField[]): this {
    this.fieldsBySelector.set(selector, fields);
    return this;
  }
}

/** An event of `type` raised inside the `data-action` element described by `dataset`. */
export function eventInsideAction(
  type: string,
  dataset: Record<string, string>,
  extra: Record<string, unknown> = {},
): DelegatedEvent & { defaultPrevented: boolean } {
  const event = {
    type,
    target: nodeInsideAction(dataset),
    defaultPrevented: false,
    preventDefault(): void {
      event.defaultPrevented = true;
    },
    ...extra,
  };
  return event;
}

/** A `change` / `input` event raised by a field carrying `data-action="<action>"` and holding `value`. */
export function fieldEvent(
  type: string,
  action: string,
  value: string,
): DelegatedEvent & { defaultPrevented: boolean } {
  const field = { value, dataset: { action }, closest: () => field };
  return eventInsideAction(type, { action }, { target: field });
}
