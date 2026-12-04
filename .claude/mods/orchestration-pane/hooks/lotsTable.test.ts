import { describe, expect, test } from 'claude-code/testing';

import { MIGRATION_PLAN, PLAN_WITHOUT_LOTS } from './fixtures';
import { lotsOf, titleOf } from './lotsTable';

describe('lotsOf', () => {
  test('reads every lot of the lots table, with its spec, name, base branch and wave', () => {
    const lots = lotsOf(MIGRATION_PLAN);

    expect(lots?.map((lot) => lot.spec)).toEqual(['244', '255', '245', '247', '248', '254']);
    expect(lots?.[1]).toEqual({ spec: '255', name: 'Frontend dev harness', baseBranch: '244', wave: '1b' });
  });

  test('takes a base branch out of its code marks', () => {
    expect(lotsOf(MIGRATION_PLAN)?.[0]?.baseBranch).toBe('master');
  });

  test('skips the tables that are no lots table', () => {
    expect(lotsOf(MIGRATION_PLAN)?.some((lot) => lot.name === 'Decision')).toBe(false);
  });

  test('finds the columns by name, in any order and among others', () => {
    const reordered = ['| Wave | Owner | Base branch | Lot | Spec |', '|---|---|---|---|---|', '| 2 | Robert | `244` | Stats page | 246 |'].join('\n');

    expect(lotsOf(reordered)).toEqual([{ spec: '246', name: 'Stats page', baseBranch: '244', wave: '2' }]);
  });

  test('leaves out a row whose spec is no number', () => {
    const table = ['| Spec | Lot | Base branch | Wave |', '|---|---|---|---|', '| tbd | Later | master | 9 |', '| 246 | Stats | 244 | 2 |'].join('\n');

    expect(lotsOf(table)?.map((lot) => lot.spec)).toEqual(['246']);
  });

  test('is null for a plan with no lots table', () => {
    expect(lotsOf(PLAN_WITHOUT_LOTS)).toBeNull();
  });
});

describe('titleOf', () => {
  test('is the first heading of the plan', () => {
    expect(titleOf(MIGRATION_PLAN, '244')).toBe('Frontend Clean Architecture migration — master plan');
  });

  test('falls back on the name given when the plan has no heading', () => {
    expect(titleOf('no heading here', '244')).toBe('244');
  });
});
