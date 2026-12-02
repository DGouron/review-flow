import { describe, it, expect } from 'vitest';

import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import { KeyInsightsPresenter } from '@/modules/statistics-insights/interface-adapters/presenters/keyInsights.presenter.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

const NOW = new Date('2024-12-15T12:00:00Z');

const daysBefore = (days: number): string =>
  new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

const reviewAt = (
  id: string,
  daysAgo: number,
  overrides: Partial<ReviewStats> = {},
): ReviewStats => ({
  ...new ReviewStatsBuilder().withId(id).withTimestamp(daysBefore(daysAgo)).build(),
  ...overrides,
});

const allThreeCandidates = () => {
  const earlyRecent = Array.from({ length: 7 }, (_, index) =>
    reviewAt(`recent-early-${index}`, 6, { duration: 300000 }),
  );
  const previous = Array.from({ length: 6 }, (_, index) =>
    reviewAt(`previous-${index}`, 40, { duration: 300000 }),
  );
  const lateRecent = Array.from({ length: 5 }, (_, index) =>
    reviewAt(`recent-late-${index}`, 5, { duration: 180000 }),
  );
  return {
    ...new ProjectStatsBuilder()
      .withAggregatedReviews([...previous, ...earlyRecent, ...lateRecent])
      .build(),
    categoryBreakdown: {
      security: 1,
      logic: 2,
      performance: 0,
      typeSafety: 0,
      style: 0,
      dependencies: 0,
    },
  };
};

describe('KeyInsightsPresenter', () => {
  it('presents one card per derived insight, ordered most-notable first', () => {
    const viewModel = new KeyInsightsPresenter().present(allThreeCandidates(), NOW);

    expect(viewModel.cards.length).toBe(3);
    expect(viewModel.isEmpty).toBe(false);
    expect(viewModel.cards.map((card) => card.key)).toEqual([
      'reviewVolume',
      'dominantCategory',
      'reviewTime',
    ]);
  });

  it('exposes language-neutral key, variant and facts so the dashboard words each card', () => {
    const viewModel = new KeyInsightsPresenter().present(allThreeCandidates(), NOW);

    expect(Object.keys(viewModel.cards[0]).toSorted()).toEqual(['facts', 'key', 'variant']);
  });

  it('presents a single card when only one candidate qualifies', () => {
    const stats = new ProjectStatsBuilder()
      .withCategoryBreakdown({
        security: 0,
        logic: 3,
        performance: 0,
        typeSafety: 0,
        style: 0,
        dependencies: 0,
      })
      .build();

    const viewModel = new KeyInsightsPresenter().present(stats, NOW);

    expect(viewModel.cards.length).toBe(1);
    expect(viewModel.cards[0]).toEqual({
      key: 'dominantCategory',
      variant: 'top',
      facts: { category: 'logic', count: 3 },
    });
  });

  it('flags the empty state with the French message when no candidate qualifies', () => {
    const viewModel = new KeyInsightsPresenter().present(new ProjectStatsBuilder().build(), NOW);

    expect(viewModel.isEmpty).toBe(true);
    expect(viewModel.cards).toEqual([]);
    expect(viewModel.emptyMessage).toBe('Aucun insight disponible pour le moment');
  });

  it('pins the code-volume assessment as the first card when diff data is present', () => {
    const stats = {
      ...new ProjectStatsBuilder()
        .withAggregatedReviews([
          new ReviewStatsBuilder()
            .withDiffStats(new DiffStatsBuilder().withAdditions(150).withDeletions(60).build())
            .withId('a')
            .build(),
          new ReviewStatsBuilder()
            .withDiffStats(new DiffStatsBuilder().withAdditions(150).withDeletions(60).build())
            .withId('b')
            .build(),
        ])
        .build(),
      categoryBreakdown: {
        security: 0,
        logic: 5,
        performance: 0,
        typeSafety: 0,
        style: 0,
        dependencies: 0,
      },
    };

    const viewModel = new KeyInsightsPresenter().present(stats, NOW);

    expect(viewModel.cards.length).toBeGreaterThan(1);
    expect(viewModel.cards[0].key).toBe('codeVolume');
  });
});
