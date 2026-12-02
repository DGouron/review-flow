import { describe, expect, test } from 'claude-code/testing';

import { askOf, bareSkill, isTaskOpening, linkOf, specSlugIn, trackerStatusOf } from './trail';
import { branchOf, headPathOf, worktreeOf } from './workspace';

const TRACKER = [
  '| Feature | Spec | Status | Date |',
  '|---------|------|--------|------|',
  '| Split stats service | [80-split-stats-service](specs/80-split-stats-service.md) — [plan](plans/80-split-stats-service.plan.md) | implemented | 2026-06-19 |',
  '| Skill list command | [59-skill-list-command](specs/59-skill-list-command.md) | drafted | 2026-03-14 |',
].join('\n');

describe('the ask', () => {
  test('leaves what the person pasted out, on one line', () => {
    const prompt = '<pasted_content id="b7">\nstack trace\n</pasted_content id="b7">\n\nwhy does the\n  webhook fail';
    expect(askOf(prompt)).toBe('why does the webhook fail');
  });

  test('opens a task only with a few words that are no command', () => {
    expect(isTaskOpening('add a token budget cap')).toBe(true);
    expect(isTaskOpening('ok go on')).toBe(false);
    expect(isTaskOpening('/implement-feature docs/specs/80-split-stats-service.md now')).toBe(false);
  });
});

describe('specSlugIn', () => {
  test('reads the slug of a spec, a plan or a report path', () => {
    expect(specSlugIn('/implement-feature docs/specs/80-split-stats-service.md')).toBe('80-split-stats-service');
    expect(specSlugIn('/repo/docs/plans/80-split-stats-service.plan.md')).toBe('80-split-stats-service');
    expect(specSlugIn('docs/reports/80-split-stats-service.report.md')).toBe('80-split-stats-service');
  });

  test('keeps the last one named, and none in a text without one', () => {
    expect(specSlugIn('docs/specs/59-skill-list-command.md then docs/specs/60-skill-install-command.md')).toBe(
      '60-skill-install-command',
    );
    expect(specSlugIn('docs/feature-tracker.md')).toBeNull();
  });
});

describe('trackerStatusOf', () => {
  test('reads the status of the row linking the spec', () => {
    expect(trackerStatusOf(TRACKER, '80-split-stats-service')).toBe('implemented');
    expect(trackerStatusOf(TRACKER, '59-skill-list-command')).toBe('drafted');
  });

  test('reads nothing for a spec the tracker does not list', () => {
    expect(trackerStatusOf(TRACKER, '257-reviewflow-harness-mods')).toBeNull();
  });
});

describe('linkOf', () => {
  test('reads a GitHub pull request or issue link', () => {
    expect(linkOf('opened https://github.com/acme/review-flow/pull/505.')).toEqual({
      url: 'https://github.com/acme/review-flow/pull/505',
      kind: 'pull',
      number: 505,
    });
    expect(linkOf('see (https://github.com/acme/review-flow/issues/46)')?.kind).toBe('issue');
  });

  test('reads nothing in a text without one', () => {
    expect(linkOf('fix: #46 plain-bug-description')).toBeNull();
  });
});

describe('the workspace', () => {
  test("follows a worktree's .git file to its own HEAD, a main checkout to its .git folder", () => {
    expect(headPathOf({ root: '/app/.claude/worktrees/w', dotGit: 'gitdir: /app/.git/worktrees/w\n' })).toBe(
      '/app/.git/worktrees/w/HEAD',
    );
    expect(headPathOf({ root: '/app', dotGit: undefined })).toBe('/app/.git/HEAD');
  });

  test('reads the branch, or a detached HEAD as its short commit', () => {
    expect(branchOf('ref: refs/heads/feat/80-split-stats\n')).toBe('feat/80-split-stats');
    expect(branchOf('8cc2a718e3f5cc047846ea09f1ab6d58466aa19c\n')).toBe('8cc2a718e (detached)');
  });

  test('names the worktree the session root sits in', () => {
    expect(worktreeOf('/Users/me/review-flow/.claude/worktrees/stats')).toBe('stats');
    expect(worktreeOf('/Users/me/review-flow')).toBeNull();
  });

  test('reads a plugin skill by its bare name', () => {
    expect(bareSkill('reviewflow:tdd')).toBe('tdd');
    expect(bareSkill('commit')).toBe('commit');
  });
});
