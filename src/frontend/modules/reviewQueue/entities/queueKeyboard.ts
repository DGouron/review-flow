/** A key press as the queue keyboard reads it (legacy `queueKeyboard.js`, SPEC-239). */
export type QueueKeyPress = {
  readonly key: string;
  readonly withModifier: boolean;
  readonly inEditableField: boolean;
};

export type QueueKeyboardContext = {
  /** The queue view is shown on a project (not the overview). */
  readonly isQueueShown: boolean;
  readonly modalOpen: boolean;
  readonly pageRowIds: readonly string[];
  readonly selectableRowIds: readonly string[];
  readonly cursorId: string | null;
};

export type QueueShortcut =
  | { readonly type: 'leave-field' }
  | { readonly type: 'focus-search' }
  | { readonly type: 'move-cursor'; readonly rowId: string }
  | { readonly type: 'toggle-check'; readonly rowId: string }
  | { readonly type: 'open-details'; readonly rowId: string };

/** The row one step away from the current one, clamped to the page edges. */
export function adjacentRowId(
  rowIds: readonly string[],
  currentId: string | null,
  step: number,
): string | null {
  if (rowIds.length === 0) return null;
  const currentIndex = currentId === null ? -1 : rowIds.indexOf(currentId);
  if (currentIndex < 0) return rowIds[0];
  return rowIds[Math.min(rowIds.length - 1, Math.max(0, currentIndex + step))];
}

function cursorShortcut(
  type: 'toggle-check' | 'open-details',
  context: QueueKeyboardContext,
): QueueShortcut | null {
  if (context.cursorId === null) return null;
  if (type === 'toggle-check' && !context.selectableRowIds.includes(context.cursorId)) return null;
  return { type, rowId: context.cursorId };
}

/** `Escape` always leaves the field; the other keys act only on the queue, outside fields and modals. */
export function resolveQueueShortcut(
  press: QueueKeyPress,
  context: QueueKeyboardContext,
): QueueShortcut | null {
  if (press.key === 'Escape') return { type: 'leave-field' };
  if (press.withModifier || press.inEditableField) return null;
  if (context.modalOpen || !context.isQueueShown) return null;
  if (press.key === '/') return { type: 'focus-search' };
  if (press.key === 'j' || press.key === 'k') {
    const rowId = adjacentRowId(context.pageRowIds, context.cursorId, press.key === 'j' ? 1 : -1);
    return rowId === null ? null : { type: 'move-cursor', rowId };
  }
  if (press.key === 'x') return cursorShortcut('toggle-check', context);
  if (press.key === 'Enter') return cursorShortcut('open-details', context);
  return null;
}
