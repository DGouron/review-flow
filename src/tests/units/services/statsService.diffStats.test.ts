import { describe, it, expect } from 'vitest';

import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

describe('StatsService DiffStats', () => {
  describe('ReviewStats', () => {
    it('should support diffStats field with additions, deletions, and commitsCount', () => {
      const diffStats = new DiffStatsBuilder().build();
      const reviewStats = new ReviewStatsBuilder().withDiffStats(diffStats).build();

      expect(reviewStats.diffStats).toEqual({
        commitsCount: 3,
        additions: 150,
        deletions: 30,
      });
    });

    it('should support null diffStats for reviews without diff data', () => {
      const reviewStats = new ReviewStatsBuilder().withDiffStats(null).build();

      expect(reviewStats.diffStats).toBeNull();
    });
  });

  describe('ProjectStats', () => {
    it('should include totalAdditions and totalDeletions aggregates', () => {
      const stats = new ProjectStatsBuilder().build();

      expect(stats.totalAdditions).toBe(0);
      expect(stats.totalDeletions).toBe(0);
    });

    it('should include averageAdditions and averageDeletions', () => {
      const stats = new ProjectStatsBuilder().build();

      expect(stats.averageAdditions).toBeNull();
      expect(stats.averageDeletions).toBeNull();
    });

    it('should compute aggregates from reviews with diffStats', () => {
      const reviews: ReviewStats[] = [
        new ReviewStatsBuilder()
          .withDiffStats(new DiffStatsBuilder().withAdditions(100).withDeletions(20).build())
          .build(),
        new ReviewStatsBuilder()
          .withDiffStats(new DiffStatsBuilder().withAdditions(200).withDeletions(40).build())
          .build(),
        new ReviewStatsBuilder().withDiffStats(null).build(),
      ];

      const stats = new ProjectStatsBuilder().withAggregatedReviews(reviews).build();

      expect(stats.totalAdditions).toBe(300);
      expect(stats.totalDeletions).toBe(60);
      expect(stats.averageAdditions).toBe(150);
      expect(stats.averageDeletions).toBe(30);
    });

    it('should return null averages when no reviews have diffStats', () => {
      const reviews: ReviewStats[] = [new ReviewStatsBuilder().withDiffStats(null).build()];

      const stats = new ProjectStatsBuilder().withAggregatedReviews(reviews).build();

      expect(stats.totalAdditions).toBe(0);
      expect(stats.totalDeletions).toBe(0);
      expect(stats.averageAdditions).toBeNull();
      expect(stats.averageDeletions).toBeNull();
    });
  });
});
