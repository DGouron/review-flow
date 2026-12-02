/**
 * Element states a controller toggles, beyond `domSeam.ts`. Real elements satisfy these shapes
 * structurally; tests use plain objects.
 */
export interface VisibilityTarget {
  hidden: boolean;
}

export interface DisableTarget {
  disabled: boolean;
}

export interface DataAttributeTarget {
  readonly dataset: { [key: string]: string | undefined };
}

function isIterable(candidate: unknown): candidate is Iterable<unknown> {
  return typeof candidate === 'object' && candidate !== null && Symbol.iterator in candidate;
}

function fieldValue(field: unknown): string | null {
  if (typeof field !== 'object' || field === null) return null;
  if (!('value' in field) || typeof field.value !== 'string') return null;
  const checkable = 'type' in field && (field.type === 'checkbox' || field.type === 'radio');
  if (checkable && !('checked' in field && field.checked === true)) return null;
  return field.value;
}

/** Values of the fields named `fieldName` inside a form: typed values, and checked boxes only. */
export function readFieldValues(form: unknown, fieldName: string): string[] {
  if (typeof form !== 'object' || form === null) return [];
  if (!('querySelectorAll' in form) || typeof form.querySelectorAll !== 'function') return [];
  const fields: unknown = form.querySelectorAll(`[name="${fieldName}"]`);
  if (!isIterable(fields)) return [];
  const values: string[] = [];
  for (const field of fields) {
    const value = fieldValue(field);
    if (value !== null) values.push(value);
  }
  return values;
}
