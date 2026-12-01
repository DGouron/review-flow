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
 * Row reached by stepping from the current one, clamped to the page edges.
 *
 * @param {string[]} rowIds
 * @param {string | null} currentId
 * @param {number} step
 * @returns {string | null}
 */
export function adjacentRowId(rowIds, currentId, step) {
  if (rowIds.length === 0) return null;
  const currentIndex = currentId === null ? -1 : rowIds.indexOf(currentId);
  if (currentIndex < 0) return rowIds[0];
  const nextIndex = Math.min(rowIds.length - 1, Math.max(0, currentIndex + step));
  return rowIds[nextIndex];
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
    const mrId = adjacentRowId(rows, context.cursorId, event.key === 'j' ? 1 : -1);
    return mrId === null ? null : { type: 'move-cursor', mrId };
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
