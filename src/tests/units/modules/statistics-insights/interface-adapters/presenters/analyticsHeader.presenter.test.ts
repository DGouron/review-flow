import { describe, it, expect } from 'vitest';

import { AnalyticsHeaderPresenter } from '@/modules/statistics-insights/interface-adapters/presenters/analyticsHeader.presenter.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

const NOW = new Date('2024-12-15T12:00:00Z');

const present = (stats = new ProjectStatsBuilder().build(), now = NOW) =>
  new AnalyticsHeaderPresenter().present(stats, now);

describe('AnalyticsHeaderPresenter', () => {
  it('exposes PRs Reviewed as the total review count', () => {
    const viewModel = present(new ProjectStatsBuilder().withTotalReviews(43).build());

    expect(viewModel.prsReviewed.labelKey).toBe('stats.kpi.prsReviewed');
    expect(viewModel.prsReviewed.value).toBe(43);
  });

  it('counts Bugs Caught as blocking plus important, suggestions excluded', () => {
    const viewModel = present(
      new ProjectStatsBuilder()
        .withTotalReviews(5)
        .withTotalBlocking(3)
        .withTotalWarnings(5)
        .build(),
    );

    expect(viewModel.bugsCaught.labelKey).toBe('stats.kpi.bugsCaught');
    expect(viewModel.bugsCaught.value).toBe(8);
  });

  it('formats Average Review Time human-readable', () => {
    const viewModel = present(
      new ProjectStatsBuilder().withTotalReviews(1).withAverageDuration(4320000).build(),
    );

    expect(viewModel.averageReviewTime.labelKey).toBe('stats.kpi.averageReviewTime');
    expect(viewModel.averageReviewTime.value).toBe('1h 12m');
  });

  it('produces the trailing twelve-month review volume series', () => {
    const reviews = [
      new ReviewStatsBuilder().withId('a').withTimestamp('2024-01-10T10:00:00Z').build(),
      new ReviewStatsBuilder().withId('b').withTimestamp('2024-12-01T10:00:00Z').build(),
    ];

    const viewModel = present(new ProjectStatsBuilder().withAggregatedReviews(reviews).build());

    expect(viewModel.reviewsPerMonth).toHaveLength(12);
    const byMonth = new Map(viewModel.reviewsPerMonth.map((point) => [point.month, point.count]));
    expect(byMonth.get('2024-01')).toBe(1);
    expect(byMonth.get('2024-12')).toBe(1);
  });

  it('hides every KPI delta in v1', () => {
    const viewModel = present(
      new ProjectStatsBuilder()
        .withAggregatedReviews([new ReviewStatsBuilder().withId('only').build()])
        .build(),
    );

    expect(viewModel.prsReviewed.delta).toBeNull();
    expect(viewModel.bugsCaught.delta).toBeNull();
    expect(viewModel.averageReviewTime.delta).toBeNull();
  });

  it('flags the empty state with the French message when there are no reviews', () => {
    const viewModel = present(new ProjectStatsBuilder().build());

    expect(viewModel.isEmpty).toBe(true);
    expect(viewModel.emptyMessage).toBe('Aucune review enregistrée');
  });

  it('is not empty when the project has at least one review', () => {
    const viewModel = present(new ProjectStatsBuilder().withTotalReviews(1).build());

    expect(viewModel.isEmpty).toBe(false);
  });
});
