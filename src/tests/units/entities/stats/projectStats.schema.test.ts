import { describe, it, expect } from 'vitest';

import {
  isValidProjectStats,
  safeParseProjectStats,
} from '@/modules/statistics-insights/entities/stats/projectStats.guard.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

describe('projectStats schema validation', () => {
  it('accepts a fully populated ProjectStats', () => {
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([new ReviewStatsBuilder().withId('r1').withScore(8).build()])
      .build();

    expect(isValidProjectStats(stats)).toBe(true);
  });

  it('accepts an empty ProjectStats', () => {
    expect(isValidProjectStats(new ProjectStatsBuilder().build())).toBe(true);
  });

  it('accepts an old-format stats.json that omits optional fields', () => {
    const oldFormat = {
      totalReviews: 2,
      totalDuration: 120000,
      averageDuration: 60000,
      totalBlocking: 1,
      totalWarnings: 3,
      reviews: [
        {
          id: 'legacy-1',
          timestamp: '2024-01-01T10:00:00Z',
          mrNumber: 1,
          duration: 60000,
          score: 7,
          blocking: 0,
          warnings: 1,
        },
      ],
      lastUpdated: '2024-01-02T10:00:00Z',
      totalAdditions: 0,
      totalDeletions: 0,
      averageAdditions: null,
      averageDeletions: null,
    };

    expect(isValidProjectStats(oldFormat)).toBe(true);
  });

  it('keeps the tally of each lot when it reads a review back', () => {
    const lots = [{ lot: 'bugs', raised: 3, kept: 2, withdrawn: 1, lowered: 1 }];
    const stats = new ProjectStatsBuilder()
      .withAggregatedReviews([new ReviewStatsBuilder().withId('r1').withLots(lots).build()])
      .build();

    const parsed = safeParseProjectStats(stats);

    expect(parsed.success && parsed.data.reviews[0]?.lots).toEqual(lots);
  });

  it('rejects an object missing required fields', () => {
    const result = safeParseProjectStats({ totalReviews: 'oops' });

    expect(result.success).toBe(false);
  });
});
