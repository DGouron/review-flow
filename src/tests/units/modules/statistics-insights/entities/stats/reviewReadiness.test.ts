import { describe, expect, it } from 'vitest';

import {
  gradeRank,
  outcomeOfReviewStats,
  readinessOf,
} from '@/modules/statistics-insights/entities/stats/reviewReadiness.js';
import { ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

describe('outcomeOfReviewStats', () => {
  it('reads the verdict and the grade the review recorded', () => {
    const review = new ReviewStatsBuilder().withVerdict('ready').withGrade('B').build();

    expect(outcomeOfReviewStats(review)).toEqual({ verdict: 'ready', grade: 'B' });
  });

  it('rebuilds them from the counts of a review recorded before verdicts', () => {
    const review = new ReviewStatsBuilder().withScore(8).withBlocking(0).withWarnings(1).build();

    expect(outcomeOfReviewStats(review)).toEqual({ verdict: 'changes', grade: 'C' });
  });

  it('has none for a review recorded before verdicts without a score', () => {
    const review = new ReviewStatsBuilder().withScore(null).build();

    expect(outcomeOfReviewStats(review)).toEqual({ verdict: null, grade: null });
  });
});

describe('readinessOf', () => {
  it('has no rate before any judged review', () => {
    const readiness = readinessOf([new ReviewStatsBuilder().withScore(null).build()]);

    expect(readiness.readyRate).toBeNull();
    expect(readiness.judged).toBe(0);
  });

  it('gives the share of ready reviews and the count of each grade', () => {
    const readiness = readinessOf([
      new ReviewStatsBuilder().withVerdict('ready').withGrade('A').build(),
      new ReviewStatsBuilder().withVerdict('ready').withGrade('B').build(),
      new ReviewStatsBuilder().withVerdict('changes').withGrade('C').build(),
      new ReviewStatsBuilder().withVerdict('changes').withGrade('D').build(),
      new ReviewStatsBuilder().withScore(null).build(),
    ]);

    expect(readiness).toEqual({
      judged: 4,
      ready: 2,
      readyRate: 50,
      grades: { A: 1, B: 1, C: 1, D: 1, E: 0 },
    });
  });
});

describe('gradeRank', () => {
  it('ranks A highest and E lowest', () => {
    expect((['A', 'B', 'C', 'D', 'E'] as const).map(gradeRank)).toEqual([4, 3, 2, 1, 0]);
  });
});
