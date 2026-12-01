import { describe, expect, it } from 'vitest';

import {
  adjacentRowId,
  isEditableTarget,
  resolveQueueShortcut,
} from '@/dashboard/modules/queueKeyboard.js';

const baseContext = {
  activeView: 'queue',
  activeTabId: '/repo/app',
  modalOpen: false,
  drawerOpen: false,
  popoverOpen: false,
  pageRowIds: ['mr-1', 'mr-2', 'mr-3'],
  selectableRowIds: ['mr-1', 'mr-2', 'mr-3'],
  cursorId: null as string | null,
};

describe('queueKeyboard module', () => {
  it('detects editable form elements and contentEditable targets', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'textarea' })).toBe(true);
    expect(isEditableTarget({ tagName: 'SELECT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: 'BUTTON', isContentEditable: false })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });

  it('moves cursor with j/k, clamps at bounds, and ignores empty pages', () => {
    expect(resolveQueueShortcut({ key: 'j', target: null }, baseContext)).toEqual({
      type: 'move-cursor',
      mrId: 'mr-1',
    });
    expect(
      resolveQueueShortcut({ key: 'j', target: null }, { ...baseContext, cursorId: 'mr-3' }),
    ).toEqual({ type: 'move-cursor', mrId: 'mr-3' });
    expect(
      resolveQueueShortcut({ key: 'k', target: null }, { ...baseContext, cursorId: 'mr-2' }),
    ).toEqual({ type: 'move-cursor', mrId: 'mr-1' });
    expect(
      resolveQueueShortcut({ key: 'j', target: null }, { ...baseContext, pageRowIds: [] }),
    ).toBeNull();
  });

  it('handles x selection, Enter drawer open, / search focus, and Escape close-overlays', () => {
    expect(resolveQueueShortcut({ key: '/', target: null }, baseContext)).toEqual({
      type: 'focus-search',
    });
    expect(
      resolveQueueShortcut({ key: 'x', target: null }, { ...baseContext, cursorId: 'mr-2' }),
    ).toEqual({ type: 'toggle-select', mrId: 'mr-2' });
    expect(
      resolveQueueShortcut(
        { key: 'x', target: null },
        { ...baseContext, cursorId: 'mr-2', selectableRowIds: ['mr-1'] },
      ),
    ).toBeNull();
    expect(
      resolveQueueShortcut({ key: 'Enter', target: null }, { ...baseContext, cursorId: 'mr-1' }),
    ).toEqual({ type: 'open-drawer', mrId: 'mr-1' });
    expect(
      resolveQueueShortcut(
        { key: 'Escape', target: { tagName: 'INPUT' } },
        { ...baseContext, drawerOpen: true },
      ),
    ).toEqual({ type: 'close-overlays' });
  });

  it('ignores non-Escape shortcuts inside inputs, modals, modifiers, or non-queue views', () => {
    expect(
      resolveQueueShortcut({ key: 'j', target: { tagName: 'INPUT' } }, baseContext),
    ).toBeNull();
    expect(resolveQueueShortcut({ key: 'j', ctrlKey: true, target: null }, baseContext)).toBeNull();
    expect(
      resolveQueueShortcut({ key: 'j', target: null }, { ...baseContext, modalOpen: true }),
    ).toBeNull();
    expect(
      resolveQueueShortcut({ key: 'j', target: null }, { ...baseContext, activeView: 'team' }),
    ).toBeNull();
    expect(
      resolveQueueShortcut({ key: 'j', target: null }, { ...baseContext, activeTabId: 'overview' }),
    ).toBeNull();
  });
});

describe('adjacentRowId', () => {
  const rowIds = ['mr-1', 'mr-2', 'mr-3'];

  it('steps to the next or previous row from the current one', () => {
    expect(adjacentRowId(rowIds, 'mr-2', 1)).toBe('mr-3');
    expect(adjacentRowId(rowIds, 'mr-2', -1)).toBe('mr-1');
  });

  it('stays on the first and last rows instead of wrapping around', () => {
    expect(adjacentRowId(rowIds, 'mr-1', -1)).toBe('mr-1');
    expect(adjacentRowId(rowIds, 'mr-3', 1)).toBe('mr-3');
  });

  it('starts from the first row when nothing is current or the current row left the page', () => {
    expect(adjacentRowId(rowIds, null, 1)).toBe('mr-1');
    expect(adjacentRowId(rowIds, 'mr-9', -1)).toBe('mr-1');
  });

  it('has no row to step to on an empty page', () => {
    expect(adjacentRowId([], 'mr-1', 1)).toBeNull();
  });
});
