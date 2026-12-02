import type { DelegatedEvent, ViewTarget } from '@/frontend/shared/foundation/domSeam.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

/**
 * DOM seams of the review queue controllers. Real elements satisfy them structurally;
 * tests use Node fakes. Element states the legacy code touched in place (disabled buttons,
 * spinning icons, field values) are read and written through the narrowing helpers below.
 */

/** `#review-queue`: the slots inside are looked up after the first render. */
export interface QueueRoot extends ShellElement {
  querySelector(selectors: string): ViewTarget | null;
}

/** Focus questions the queue asks the page (legacy `document.activeElement`). */
export interface QueueFocus {
  isSearchFocused(): boolean;
  focusSearch(): void;
  /** Legacy `Escape`: blurs the focused text input. */
  leaveField(): void;
  /** A blocking dialog (settings or dormant close) is open. */
  isModalOpen(): boolean;
}

function fieldOf(candidate: unknown, field: string): unknown {
  return typeof candidate === 'object' && candidate !== null
    ? Reflect.get(candidate, field)
    : undefined;
}

export function valueOf(element: unknown): string {
  const value = fieldOf(element, 'value');
  return typeof value === 'string' ? value : '';
}

export function isCheckedElement(element: unknown): boolean {
  return fieldOf(element, 'checked') === true;
}

export function setDisabled(element: unknown, isDisabled: boolean): void {
  if (typeof element === 'object' && element !== null && 'disabled' in element) {
    element.disabled = isDisabled;
  }
}

type ClassToggle = { readonly classList: { toggle(token: string, force?: boolean): boolean } };

function isClassToggle(candidate: unknown): candidate is ClassToggle {
  const classList = fieldOf(candidate, 'classList');
  return typeof classList === 'object' && classList !== null && 'toggle' in classList;
}

/** Legacy sync button: its Lucide icon spins while the threads synchronise. */
export function setIconSpinning(button: unknown, isSpinning: boolean): void {
  const query = fieldOf(button, 'querySelector');
  if (typeof query !== 'function') return;
  const icon: unknown = Reflect.apply(query, button, ['[data-lucide], svg']);
  if (isClassToggle(icon)) icon.classList.toggle('spinning', isSpinning);
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function isEditableTarget(target: unknown): boolean {
  if (fieldOf(target, 'isContentEditable') === true) return true;
  const tagName = fieldOf(target, 'tagName');
  return typeof tagName === 'string' && EDITABLE_TAGS.has(tagName.toUpperCase());
}

export function hasModifierKey(event: DelegatedEvent): boolean {
  return ['ctrlKey', 'metaKey', 'altKey'].some((key) => fieldOf(event, key) === true);
}
