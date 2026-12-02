import { describe, expect, test } from 'claude-code/testing';

import { boardOf, isBranchOfLot, lotOfBranch, mergeCheckPrompt, specOfBranch, summaryOf } from './board';
import {
  APP_SHELL_DRAFT,
  DEV_HARNESS,
  FOUNDATION,
  MIGRATION_PLAN,
  OLD_CLOSED_FOUNDATION,
  SETUP_WIZARD,
  STACK,
} from './fixtures';
import { lotsOf } from './lotsTable';

const LOTS = lotsOf(MIGRATION_PLAN) ?? [];
const lot = (spec: string) => LOTS.find((each) => each.spec === spec) ?? { spec, name: '', baseBranch: '', wave: '' };

describe('the branch of a lot', () => {
  test('is <kind>/<spec>-<slug>', () => {
    expect(isBranchOfLot('refactor/244-frontend-foundation', lot('244'))).toBe(true);
    expect(isBranchOfLot('chore/244-anything', lot('244'))).toBe(true);
  });

  test('is not a branch of another spec that starts with the same digits', () => {
    expect(isBranchOfLot('refactor/2445-other', lot('244'))).toBe(false);
    expect(isBranchOfLot('refactor/1244-other', lot('244'))).toBe(false);
  });

  test('names the lot a session works on, and none for an unrelated branch', () => {
    expect(lotOfBranch(LOTS, 'refactor/245-setup-wizard')?.name).toBe('Setup wizard');
    expect(lotOfBranch(LOTS, 'fix/501-require-spec-portable-grep')).toBeNull();
    expect(lotOfBranch(LOTS, 'master')).toBeNull();
  });

  test('carries its spec number', () => {
    expect(specOfBranch('refactor/245-setup-wizard')).toBe('245');
    expect(specOfBranch('worktree-agent-1')).toBeNull();
  });
});

describe('boardOf', () => {
  test('pairs each lot with its pull request, an open one over an older closed one', () => {
    const board = boardOf(LOTS, STACK);

    expect(board.rows.find((row) => row.lot.spec === '244')?.pull?.number).toBe(FOUNDATION.number);
    expect(board.rows.find((row) => row.lot.spec === '248')?.pull).toBeNull();
  });

  test('keeps a merged pull request over a closed one', () => {
    const merged = { ...FOUNDATION, state: 'MERGED' };

    const board = boardOf(LOTS, [OLD_CLOSED_FOUNDATION, merged]);

    expect(board.rows[0]?.standing).toBe('merged');
  });

  test('says where each pull request stands', () => {
    const standings = Object.fromEntries(boardOf(LOTS, STACK).rows.map((row) => [row.lot.spec, row.standing]));

    expect(standings).toEqual({
      '244': 'mergeable',
      '255': 'mergeable',
      '245': 'conflicts',
      '247': 'draft',
      '248': null,
      '254': null,
    });
  });

  test('shows the lots without pull requests while gh has not answered', () => {
    const board = boardOf(LOTS, null);

    expect(board.rows).toHaveLength(LOTS.length);
    expect(board.toMerge).toEqual([]);
  });
});

describe('the pull requests to merge', () => {
  test('lists the base of the stack first, then the pull request stacked on it', () => {
    const toMerge = boardOf(LOTS, [DEV_HARNESS, FOUNDATION]).toMerge;

    expect(toMerge.map((row) => row.pull.number)).toEqual([FOUNDATION.number, DEV_HARNESS.number]);
    expect(toMerge[0]?.parent).toBeNull();
    expect(toMerge[1]?.parent?.number).toBe(FOUNDATION.number);
  });

  test('leaves out drafts, conflicts and pull requests of no lot', () => {
    const toMerge = boardOf(LOTS, STACK).toMerge;

    expect(toMerge.map((row) => row.pull.number)).toEqual([FOUNDATION.number, DEV_HARNESS.number]);
    expect(toMerge.map((row) => row.pull.number)).not.toContain(SETUP_WIZARD.number);
    expect(toMerge.map((row) => row.pull.number)).not.toContain(APP_SHELL_DRAFT.number);
  });

  test('treats a pull request whose parent is merged as the base of its stack', () => {
    const merged = { ...FOUNDATION, state: 'MERGED' };

    const toMerge = boardOf(LOTS, [DEV_HARNESS, merged]).toMerge;

    expect(toMerge.map((row) => [row.pull.number, row.parent])).toEqual([[DEV_HARNESS.number, null]]);
  });

  test('orders stacks of the same depth by wave', () => {
    const shell = { ...APP_SHELL_DRAFT, isDraft: false };

    const toMerge = boardOf(LOTS, [shell, DEV_HARNESS, FOUNDATION]).toMerge;

    expect(toMerge.map((row) => row.lot.spec)).toEqual(['244', '255', '247']);
  });

  test('is summed up with the lots', () => {
    expect(summaryOf(boardOf(LOTS, STACK))).toBe('6 lots · 0 merged · 4 open · 2 to merge');
  });

  test('drafts a check before the merge, never the merge itself', () => {
    const [first] = boardOf(LOTS, [FOUNDATION]).toMerge;

    const prompt = first === undefined ? '' : mergeCheckPrompt(first);

    expect(prompt).toContain('#503');
    expect(prompt).toContain('Do not merge, push or comment.');
  });
});
