import {
  conventionalSubject,
  worktreeSubject,
} from '@/frontend/modules/worktrees/entities/reviewTitle.js';
import {
  changedMetricKeys,
  cleanupKey,
  parseCleanupTarget,
  parseWorktreePlatform,
  worktreeTotals,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';

describe('changedMetricKeys', () => {
  const totals = worktreeTotals(new WorktreePoolBuilder().build());

  it('reports nothing against an unknown previous pool', () => {
    expect(changedMetricKeys(null, totals)).toEqual([]);
  });

  it('reports the counts that changed, in metric order', () => {
    expect(changedMetricKeys({ ...totals, stale: 4, total: 9 }, totals)).toEqual([
      'total',
      'stale',
    ]);
  });
});

describe('conventionalSubject', () => {
  it('drops the conventional prefix and upper-cases the subject', () => {
    expect(conventionalSubject('feat(api)!: add rate limiting')).toBe('Add rate limiting');
    expect(conventionalSubject('fix: typo')).toBe('Typo');
  });

  it('keeps a title that is not conventional', () => {
    expect(conventionalSubject('Record the session')).toBe('Record the session');
  });
});

describe('worktreeSubject', () => {
  const reviews = [{ projectPath: 'acme/api', mrNumber: 42, title: 'feat: add cache' }];

  it('names a worktree after the review on the same project and merge request', () => {
    expect(worktreeSubject(reviews, 'acme/api', 42)).toBe('Add cache');
  });

  it('has no subject without a matching review or with an empty title', () => {
    expect(worktreeSubject(reviews, 'acme/web', 42)).toBeNull();
    expect(worktreeSubject([{ ...reviews[0], title: '' }], 'acme/api', 42)).toBeNull();
  });
});

describe('worktree cleanup identity', () => {
  it('keys a worktree by platform, project and merge request', () => {
    expect(cleanupKey({ platform: 'github', projectPath: 'acme/app', mrNumber: 7 })).toBe(
      'github:acme/app:7',
    );
  });

  it('reads a cleanup target from the button data, nothing when a field is missing', () => {
    expect(parseCleanupTarget('gitlab', 'acme/api', '42')).toEqual({
      platform: 'gitlab',
      projectPath: 'acme/api',
      mrNumber: 42,
    });
    expect(parseCleanupTarget('gitlab', null, '42')).toBeNull();
    expect(parseCleanupTarget('gitlab', 'acme/api', null)).toBeNull();
    expect(parseCleanupTarget('gitlab', 'acme/api', 'x')).toBeNull();
  });

  it('accepts only the two platforms', () => {
    expect(parseWorktreePlatform('gitlab')).toBe('gitlab');
    expect(parseWorktreePlatform('bitbucket')).toBeNull();
    expect(parseWorktreePlatform(null)).toBeNull();
  });
});
