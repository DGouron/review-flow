import { describe, it, expect } from 'vitest';

import type { ReviewEvent } from '@/modules/tracking/entities/tracking/reviewEvent.js';
import { MrDiffStatsPresenter } from '@/modules/tracking/interface-adapters/presenters/mrDiffStats.presenter.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

function reviewEvent(overrides: Partial<ReviewEvent> = {}): ReviewEvent {
  return {
    type: 'review',
    timestamp: '2024-01-15T10:00:00Z',
    durationMs: 60000,
    score: 8,
    blocking: 0,
    warnings: 0,
    suggestions: 0,
    threadsClosed: 0,
    threadsOpened: 0,
    diffStats: null,
    ...overrides,
  };
}

describe('attachDiffStatsToMrs', () => {
  it('attaches the matching MR diff stats from project stats onto the latest review event', () => {
    const mrs = [
      new TrackedMrBuilder().withId('mr-1').withMrNumber(5438).withReviews([reviewEvent()]).build(),
    ];
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder()
          .withMrNumber(5438)
          .withDiffStats({ commitsCount: 3, additions: 120, deletions: 40 })
          .build(),
      ])
      .build();

    const [enriched] = new MrDiffStatsPresenter().present(mrs, stats);

    expect(enriched.reviews.at(-1)?.diffStats).toEqual({
      commitsCount: 3,
      additions: 120,
      deletions: 40,
    });
  });

  it('uses the most recent diff stats when an MR has several review entries', () => {
    const mrs = [new TrackedMrBuilder().withMrNumber(7).withReviews([reviewEvent()]).build()];
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder()
          .withId('older')
          .withMrNumber(7)
          .withDiffStats({ commitsCount: 1, additions: 10, deletions: 5 })
          .build(),
        new ReviewStatsBuilder()
          .withId('newer')
          .withMrNumber(7)
          .withDiffStats({ commitsCount: 2, additions: 99, deletions: 8 })
          .build(),
      ])
      .build();

    const [enriched] = new MrDiffStatsPresenter().present(mrs, stats);

    expect(enriched.reviews.at(-1)?.diffStats).toEqual({
      commitsCount: 2,
      additions: 99,
      deletions: 8,
    });
  });

  it('leaves an MR untouched when no matching diff stats exist (older than the retained window)', () => {
    const mrs = [new TrackedMrBuilder().withMrNumber(999).withReviews([reviewEvent()]).build()];
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder()
          .withMrNumber(1)
          .withDiffStats({ commitsCount: 1, additions: 10, deletions: 5 })
          .build(),
      ])
      .build();

    const [enriched] = new MrDiffStatsPresenter().present(mrs, stats);

    expect(enriched.reviews.at(-1)?.diffStats).toBeNull();
  });

  it('returns the MRs unchanged when project stats are absent', () => {
    const mrs = [new TrackedMrBuilder().withMrNumber(5438).withReviews([reviewEvent()]).build()];

    expect(new MrDiffStatsPresenter().present(mrs, null)).toBe(mrs);
  });

  it('does not crash on an MR with no review events', () => {
    const mrs = [new TrackedMrBuilder().withMrNumber(5438).withReviews([]).build()];
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder()
          .withMrNumber(5438)
          .withDiffStats({ commitsCount: 3, additions: 120, deletions: 40 })
          .build(),
      ])
      .build();

    const [enriched] = new MrDiffStatsPresenter().present(mrs, stats);

    expect(enriched.reviews).toEqual([]);
  });
});
