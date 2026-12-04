import { describe, it, expect } from 'vitest';

import { StatsSummaryPresenter } from '@/modules/statistics-insights/interface-adapters/presenters/statsSummary.presenter.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

const presenter = new StatsSummaryPresenter();

describe('StatsSummaryPresenter aggregates', () => {
  it('exposes existing aggregates (totalReviews, durations, readiness, counts)', () => {
    const stats = new ProjectStatsBuilder()
      .withTotalReviews(5)
      .withTotalDuration(5 * 60_000)
      .withAverageDuration(60_000)
      .withReviews([
        new ReviewStatsBuilder().withId('a').withVerdict('ready').withGrade('B').build(),
        new ReviewStatsBuilder().withId('b').withVerdict('changes').withGrade('C').build(),
      ])
      .withTotalBlocking(3)
      .withTotalWarnings(4)
      .build();

    const summary = presenter.present(stats);

    expect(summary.totalReviews).toBe(5);
    expect(summary.readyRate).toBe('50%');
    expect(summary.grades).toEqual({ A: 0, B: 1, C: 1, D: 0, E: 0 });
    expect(summary.totalBlocking).toBe(3);
    expect(summary.totalWarnings).toBe(4);
    expect(summary.bugsDetected).toBe(7);
  });

  it('includes diff aggregates when reviews carry diffStats', () => {
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder()
          .withDiffStats(new DiffStatsBuilder().withAdditions(100).withDeletions(20).build())
          .build(),
        new ReviewStatsBuilder()
          .withDiffStats(new DiffStatsBuilder().withAdditions(50).withDeletions(10).build())
          .build(),
      ])
      .build();

    const summary = presenter.present(stats);

    expect(summary.totalAdditions).toBe(150);
    expect(summary.totalDeletions).toBe(30);
    expect(summary.totalCommits).toBe(6);
    expect(summary.averageAdditions).toBe('75.0');
    expect(summary.averageDeletions).toBe('15.0');
    expect(summary.averageCommits).toBe('3.0');
    expect(summary.totalLinesReviewed).toBe(180);
  });

  it('formats diff averages as "-" when no review carries diffStats', () => {
    const summary = presenter.present(new ProjectStatsBuilder().build());

    expect(summary.averageAdditions).toBe('-');
    expect(summary.averageDeletions).toBe('-');
    expect(summary.averageCommits).toBe('-');
    expect(summary.totalCommits).toBe(0);
    expect(summary.totalLinesReviewed).toBe(0);
  });

  it('renders readyRate as "-" when no review was judged', () => {
    const stats = new ProjectStatsBuilder()
      .withReviews([new ReviewStatsBuilder().withId('a').withScore(null).build()])
      .build();

    expect(presenter.present(stats).readyRate).toBe('-');
  });

  it('reads a review recorded before verdicts through its counts', () => {
    const stats = new ProjectStatsBuilder()
      .withReviews([
        new ReviewStatsBuilder().withId('a').withScore(9).withBlocking(0).withWarnings(0).build(),
        new ReviewStatsBuilder().withId('b').withScore(6).withBlocking(1).withWarnings(0).build(),
      ])
      .build();

    expect(presenter.present(stats).readyRate).toBe('50%');
  });
});

describe('StatsSummaryPresenter duration formatting', () => {
  it('formats durations including hours when above one hour', () => {
    const summary = presenter.present(
      new ProjectStatsBuilder()
        .withTotalDuration(3 * 3600000 + 25 * 60000)
        .withAverageDuration(90 * 60000)
        .build(),
    );

    expect(summary.totalTime).toBe('3h 25m');
    expect(summary.averageTime).toBe('1h 30m');
  });

  it('formats durations as minutes only when below one hour', () => {
    const summary = presenter.present(
      new ProjectStatsBuilder()
        .withTotalDuration(45 * 60000)
        .withAverageDuration(45 * 60000)
        .build(),
    );

    expect(summary.totalTime).toBe('45m');
    expect(summary.averageTime).toBe('45m');
  });
});

describe('StatsSummaryPresenter trends', () => {
  const reviewsOf = (prefix: string, verdict: 'ready' | 'changes', blocking: number, count = 5) =>
    Array.from({ length: count }, (_, index) =>
      new ReviewStatsBuilder()
        .withId(`${prefix}${index}`)
        .withVerdict(verdict)
        .withGrade('B')
        .withBlocking(blocking)
        .build(),
    );

  it('keeps trends stable when there are too few reviews to compare', () => {
    const summary = presenter.present(
      new ProjectStatsBuilder().withAggregatedReviews(reviewsOf('a', 'ready', 0, 2)).build(),
    );

    expect(summary.trend.readiness).toBe('stable');
    expect(summary.trend.blocking).toBe('stable');
  });

  it('reports readiness up and blocking up when recent reviews improve', () => {
    const summary = presenter.present(
      new ProjectStatsBuilder()
        .withAggregatedReviews([...reviewsOf('p', 'changes', 3), ...reviewsOf('r', 'ready', 0)])
        .build(),
    );

    expect(summary.trend.readiness).toBe('up');
    expect(summary.trend.blocking).toBe('up');
  });

  it('reports readiness down and blocking down when recent reviews worsen', () => {
    const summary = presenter.present(
      new ProjectStatsBuilder()
        .withAggregatedReviews([...reviewsOf('p', 'ready', 0), ...reviewsOf('r', 'changes', 4)])
        .build(),
    );

    expect(summary.trend.readiness).toBe('down');
    expect(summary.trend.blocking).toBe('down');
  });

  it('keeps readiness stable when no review was judged in either window', () => {
    const unjudged = Array.from({ length: 10 }, (_, index) =>
      new ReviewStatsBuilder().withId(`u${index}`).withScore(null).withBlocking(1).build(),
    );

    const summary = presenter.present(
      new ProjectStatsBuilder().withAggregatedReviews(unjudged).build(),
    );

    expect(summary.trend.readiness).toBe('stable');
  });

  it('keeps readiness stable when the share moves by less than ten points', () => {
    const summary = presenter.present(
      new ProjectStatsBuilder()
        .withAggregatedReviews([...reviewsOf('p', 'ready', 1), ...reviewsOf('r', 'ready', 1)])
        .build(),
    );

    expect(summary.trend.readiness).toBe('stable');
    expect(summary.trend.blocking).toBe('stable');
  });
});

describe('StatsSummaryPresenter review period', () => {
  it('reports the first and last review days as ISO dates with the day span', () => {
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder().withId('a').withTimestamp('2024-02-12T10:00:00Z').build(),
        new ReviewStatsBuilder().withId('b').withTimestamp('2024-06-23T10:00:00Z').build(),
      ])
      .build();

    const summary = presenter.present(stats);

    expect(summary.period).toEqual({ from: '2024-02-12', to: '2024-06-23', days: 132 });
  });

  it('orders the period from earliest to latest regardless of review order', () => {
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([
        new ReviewStatsBuilder().withId('late').withTimestamp('2024-06-23T10:00:00Z').build(),
        new ReviewStatsBuilder().withId('early').withTimestamp('2024-02-12T10:00:00Z').build(),
      ])
      .build();

    const summary = presenter.present(stats);

    expect(summary.period?.from).toBe('2024-02-12');
    expect(summary.period?.to).toBe('2024-06-23');
  });

  it('has no period when the project has no reviews', () => {
    const summary = presenter.present(new ProjectStatsBuilder().build());

    expect(summary.period).toBeNull();
  });
});
