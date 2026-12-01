/**
 * Dashboard module — pure keyboard triage state machine (SPEC-239).
 * Handles j/k/x/Enter///Escape with focus safety inside editable fields.
 */

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * @param {{ tagName?: string, isContentEditable?: boolean } | null | undefined} target
 * @returns {boolean}
 */
export function isEditableTarget(target) {
  if (!target) return false;
  if (target.isContentEditable === true) return true;
  const tagName = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  return EDITABLE_TAGS.has(tagName);
}

/**
 * @param {{
 *   key: string,
 *   ctrlKey?: boolean,
 *   metaKey?: boolean,
 *   altKey?: boolean,
 *   target?: { tagName?: string, isContentEditable?: boolean } | null,
 * }} event
 * @param {{
 *   activeView: string,
 *   activeTabId: string,
 *   modalOpen: boolean,
 *   drawerOpen: boolean,
 *   popoverOpen: boolean,
 *   pageRowIds: string[],
 *   selectableRowIds: string[],
 *   cursorId: string | null,
 * }} context
 * @returns {{ type: 'close-overlays' } | { type: 'focus-search' } | { type: 'move-cursor', mrId: string } | { type: 'toggle-select', mrId: string } | { type: 'open-drawer', mrId: string } | null}
 */
export function resolveQueueShortcut(event, context) {
  if (event.key === 'Escape') {
    return { type: 'close-overlays' };
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (isEditableTarget(event.target)) return null;
  if (context.modalOpen || context.activeView !== 'queue' || context.activeTabId === 'overview') {
    return null;
  }

  if (event.key === '/') {
    return { type: 'focus-search' };
  }

  const rows = context.pageRowIds;
  if (event.key === 'j' || event.key === 'k') {
    if (rows.length === 0) return null;
    const currentIndex = context.cursorId === null ? -1 : rows.indexOf(context.cursorId);
    const nextIndex =
      event.key === 'j'
        ? currentIndex < 0
          ? 0
          : Math.min(rows.length - 1, currentIndex + 1)
        : currentIndex <= 0
          ? 0
          : currentIndex - 1;
    return { type: 'move-cursor', mrId: rows[nextIndex] };
  }

  if (event.key === 'x') {
    if (context.cursorId === null) return null;
    if (!context.selectableRowIds.includes(context.cursorId)) return null;
    return { type: 'toggle-select', mrId: context.cursorId };
  }

  if (event.key === 'Enter') {
    if (context.cursorId === null) return null;
    return { type: 'open-drawer', mrId: context.cursorId };
  }

  return null;
}
