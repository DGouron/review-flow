import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

/** A form control whose value a controller reads or writes; real inputs and selects satisfy it. */
export interface ValueField {
  value: string;
}

/**
 * The elements matching `selector` inside a rendered region, looked up when the controller needs
 * them, so it can update them in place: the reader's edits, focus and pointer drag survive.
 */
export type ElementLookup = (selector: string) => readonly ShellElement[];

/** The form controls matching `selector` inside a rendered region. */
export type FieldLookup = (selector: string) => readonly ValueField[];
