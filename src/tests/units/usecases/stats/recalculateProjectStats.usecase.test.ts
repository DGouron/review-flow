import { describe, it, expect } from 'vitest';

import { recalculateProjectStats } from '@/modules/statistics-insights/usecases/stats/recalculateProjectStats.usecase.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { InMemoryStatsGateway } from '@/tests/stubs/stats.stub.js';

describe('recalculateProjectStats', () => {
  it('should recalculate the review count from reviews', () => {
    const statsGateway = new InMemoryStatsGateway();
    const reviews = [
      new ReviewStatsBuilder().withId('r1').withScore(6).withMrNumber(1).build(),
      new ReviewStatsBuilder().withId('r2').withScore(8).withMrNumber(2).build(),
      new ReviewStatsBuilder().withId('r3').withScore(10).withMrNumber(3).build(),
    ];
    const projectStats = new ProjectStatsBuilder().withReviews(reviews).withTotalReviews(0).build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    const result = recalculateProjectStats('/test/project', {
      statsGateway,
    });

    expect(result.totalReviews).toBe(3);
  });

  it('should compute diff stat aggregates from reviews with diffStats', () => {
    const statsGateway = new InMemoryStatsGateway();
    const reviews = [
      new ReviewStatsBuilder()
        .withDiffStats({ commitsCount: 2, additions: 100, deletions: 20 })
        .withId('r1')
        .withMrNumber(1)
        .build(),
      new ReviewStatsBuilder()
        .withDiffStats({ commitsCount: 1, additions: 50, deletions: 10 })
        .withId('r2')
        .withMrNumber(2)
        .build(),
    ];
    const projectStats = new ProjectStatsBuilder().withReviews(reviews).build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    const result = recalculateProjectStats('/test/project', {
      statsGateway,
    });

    expect(result.totalAdditions).toBe(150);
    expect(result.totalDeletions).toBe(30);
    expect(result.totalCommits).toBe(3);
    expect(result.averageAdditions).toBe(75);
    expect(result.averageDeletions).toBe(15);
    expect(result.averageCommits).toBe(1.5);
    expect(result.diffStatsReviewCount).toBe(2);
  });

  it('should exclude null diffStats from averages', () => {
    const statsGateway = new InMemoryStatsGateway();
    const reviews = [
      new ReviewStatsBuilder()
        .withDiffStats({ commitsCount: 2, additions: 100, deletions: 20 })
        .withId('r1')
        .withMrNumber(1)
        .build(),
      new ReviewStatsBuilder().withId('r2').withMrNumber(2).withDiffStats(null).build(),
      new ReviewStatsBuilder()
        .withDiffStats({ commitsCount: 1, additions: 50, deletions: 10 })
        .withId('r3')
        .withMrNumber(3)
        .build(),
    ];
    const projectStats = new ProjectStatsBuilder().withReviews(reviews).build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    const result = recalculateProjectStats('/test/project', {
      statsGateway,
    });

    expect(result.totalAdditions).toBe(150);
    expect(result.totalDeletions).toBe(30);
    expect(result.totalCommits).toBe(3);
    expect(result.averageAdditions).toBe(75);
    expect(result.averageDeletions).toBe(15);
    expect(result.averageCommits).toBe(1.5);
    expect(result.diffStatsReviewCount).toBe(2);
  });

  it('should handle empty reviews array', () => {
    const statsGateway = new InMemoryStatsGateway();
    const projectStats = new ProjectStatsBuilder().withReviews([]).build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    const result = recalculateProjectStats('/test/project', {
      statsGateway,
    });

    expect(result.totalReviews).toBe(0);
    expect(result.totalDuration).toBe(0);
    expect(result.averageDuration).toBe(0);
    expect(result.totalBlocking).toBe(0);
    expect(result.totalWarnings).toBe(0);
    expect(result.totalAdditions).toBe(0);
    expect(result.totalDeletions).toBe(0);
    expect(result.totalCommits).toBe(0);
    expect(result.averageAdditions).toBe(0);
    expect(result.averageDeletions).toBe(0);
    expect(result.averageCommits).toBe(0);
    expect(result.diffStatsReviewCount).toBe(0);
  });

  it('should recalculate totalDuration and averageDuration', () => {
    const statsGateway = new InMemoryStatsGateway();
    const reviews = [
      new ReviewStatsBuilder().withId('r1').withDuration(60000).withMrNumber(1).build(),
      new ReviewStatsBuilder().withId('r2').withDuration(120000).withMrNumber(2).build(),
    ];
    const projectStats = new ProjectStatsBuilder()
      .withReviews(reviews)
      .withTotalDuration(0)
      .withAverageDuration(0)
      .build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    const result = recalculateProjectStats('/test/project', {
      statsGateway,
    });

    expect(result.totalDuration).toBe(180000);
    expect(result.averageDuration).toBe(90000);
  });

  it('should recalculate totalBlocking and totalWarnings', () => {
    const statsGateway = new InMemoryStatsGateway();
    const reviews = [
      new ReviewStatsBuilder().withId('r1').withBlocking(2).withWarnings(3).withMrNumber(1).build(),
      new ReviewStatsBuilder().withId('r2').withBlocking(1).withWarnings(4).withMrNumber(2).build(),
    ];
    const projectStats = new ProjectStatsBuilder().withReviews(reviews).build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    const result = recalculateProjectStats('/test/project', {
      statsGateway,
    });

    expect(result.totalBlocking).toBe(3);
    expect(result.totalWarnings).toBe(7);
  });

  it('should save the recalculated stats', () => {
    const statsGateway = new InMemoryStatsGateway();
    const reviews = [new ReviewStatsBuilder().withId('r1').withScore(7).withMrNumber(1).build()];
    const projectStats = new ProjectStatsBuilder().withReviews(reviews).build();
    statsGateway.saveProjectStats('/test/project', projectStats);

    recalculateProjectStats('/test/project', { statsGateway });

    const saved = statsGateway.loadProjectStats('/test/project');
    expect(saved?.totalReviews).toBe(1);
  });
});
