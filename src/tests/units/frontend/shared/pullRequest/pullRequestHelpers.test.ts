import { parseConventionalTitle } from '@/frontend/shared/pullRequest/conventionalTitle.js';
import { idleAgeOf } from '@/frontend/shared/pullRequest/idleAge.js';
import type { PriorityCandidate } from '@/frontend/shared/pullRequest/nowLanePriority.js';
import { rankForNowLane } from '@/frontend/shared/pullRequest/nowLanePriority.js';
import { parseQueueLane } from '@/frontend/shared/pullRequest/pullRequestRow.js';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');

function candidate(id: string, changes: Partial<PriorityCandidate> = {}): PriorityCandidate {
  return {
    id,
    mrNumber: Number(id),
    openThreads: 0,
    grade: 'B',
    lastReviewAt: '2026-12-02T10:00:00.000Z',
    createdAt: null,
    ...changes,
  };
}

describe('conventional title', () => {
  it('splits scope, breaking mark and subject, capitalised', () => {
    expect(parseConventionalTitle('feat(api)!: add rate limiting')).toEqual({
      scope: 'api',
      breaking: true,
      subject: 'Add rate limiting',
    });
    expect(parseConventionalTitle('fix: typo')).toEqual({
      scope: null,
      breaking: false,
      subject: 'Typo',
    });
  });

  it('keeps a free-form title untouched', () => {
    expect(parseConventionalTitle('Update the README')).toEqual({
      scope: null,
      breaking: false,
      subject: 'Update the README',
    });
  });
});

describe('idle age', () => {
  it('reads today, yesterday, days up to a month, then months', () => {
    expect(idleAgeOf(0)).toEqual({ kind: 'today' });
    expect(idleAgeOf(1)).toEqual({ kind: 'yesterday' });
    expect(idleAgeOf(30)).toEqual({ kind: 'days', count: 30 });
    expect(idleAgeOf(75)).toEqual({ kind: 'months', count: 3 });
  });
});

describe('now-lane priority', () => {
  it('ranks open threads first, then the quality gap', () => {
    const ranked = rankForNowLane(
      [candidate('1'), candidate('2', { openThreads: 2 }), candidate('3', { grade: 'E' })],
      'B',
      NOW,
    );

    expect(ranked.map((item) => item.id)).toEqual(['2', '3', '1']);
  });

  it('breaks ties by the oldest reference date, then the number, then the id', () => {
    const ranked = rankForNowLane(
      [
        candidate('9', { lastReviewAt: null, createdAt: null }),
        candidate('5'),
        candidate('4'),
        candidate('7', { lastReviewAt: '2026-12-02T10:00:00.000Z', mrNumber: null }),
      ],
      'B',
      NOW,
    );

    expect(ranked.map((item) => item.id)).toEqual(['4', '5', '7', '9']);
  });

  it('does not reorder its input', () => {
    const input = [candidate('1'), candidate('2', { openThreads: 1 })];

    rankForNowLane(input, 'B', NOW);

    expect(input.map((item) => item.id)).toEqual(['1', '2']);
  });
});

describe('queue lane', () => {
  it('recognises the seven lanes only', () => {
    expect(parseQueueLane('dormant')).toBe('dormant');
    expect(parseQueueLane('elsewhere')).toBeNull();
  });
});
