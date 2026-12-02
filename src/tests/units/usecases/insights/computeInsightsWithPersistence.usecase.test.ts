import { describe, it, expect } from 'vitest';

import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import { computeDeveloperInsights } from '@/modules/statistics-insights/usecases/insights/computeDeveloperInsights.usecase.js';
import { computeInsightsWithPersistence } from '@/modules/statistics-insights/usecases/insights/computeInsightsWithPersistence.usecase.js';
import { computeTeamInsights } from '@/modules/statistics-insights/usecases/insights/computeTeamInsights.usecase.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import {
  PersistedDeveloperMetricsBuilder,
  PersistedInsightsDataBuilder,
} from '@/tests/builders/persistedInsightsData.builder.js';
import { ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

function createReviewsForDeveloper(
  developerName: string,
  count: number,
  overrides: Partial<ReviewStats> = {},
): ReviewStats[] {
  return Array.from({ length: count }, (_, index) => ({
    ...new ReviewStatsBuilder()
      .withId(`${developerName}-${index}`)
      .withAssignedBy(developerName)
      .withMrNumber(index + 1)
      .withTimestamp(new Date(2024, 0, index + 1).toISOString())
      .build(),
    ...overrides,
  }));
}

describe('computeInsightsWithPersistence', () => {
  describe('first run (no persisted data)', () => {
    it('should return same developer insights as computeDeveloperInsights when persistedData is null', () => {
      const reviews = createReviewsForDeveloper('alice', 6, { score: 8, blocking: 0, warnings: 1 });

      const result = computeInsightsWithPersistence(reviews, null);
      const expectedInsights = computeDeveloperInsights(reviews);
      const expectedTeam = computeTeamInsights(expectedInsights);

      expect(result.developerInsights).toEqual(expectedInsights);
      expect(result.teamInsight).toEqual(expectedTeam);
    });

    it('should return persistedData with all review IDs marked as processed', () => {
      const reviews = createReviewsForDeveloper('alice', 6, { score: 8 });

      const result = computeInsightsWithPersistence(reviews, null);

      const reviewIds = reviews.map((review) => review.id);
      for (const id of reviewIds) {
        expect(result.persistedData.processedReviewIds).toContain(id);
      }
    });

    it('should return empty insights for reviews without assignedBy', () => {
      const reviews = [
        new ReviewStatsBuilder().withId('r1').withoutAssignedBy().build(),
        new ReviewStatsBuilder().withId('r2').withoutAssignedBy().build(),
      ];

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toEqual([]);
    });
  });

  describe('identifying new reviews', () => {
    it('should only process reviews not in processedReviewIds', () => {
      const reviews = [
        ...createReviewsForDeveloper('alice', 3, { score: 8 }),
        new ReviewStatsBuilder()
          .withId('alice-new-1')
          .withAssignedBy('alice')
          .withMrNumber(100)
          .withScore(9)
          .build(),
      ];
      const existingIds = reviews.slice(0, 3).map((review) => review.id);

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(3)
            .withJudgedReviewCount(3)
            .withReadyReviewCount(0)
            .withTotalBlocking(3)
            .withTotalWarnings(6)
            .withTotalSuggestions(9)
            .withTotalDuration(180000)
            .withTotalAdditions(0)
            .withTotalDeletions(0)
            .withDiffStatsReviewCount(0)
            .withRecentReviews(reviews.slice(0, 3))
            .build(),
        ])
        .withProcessedReviewIds(existingIds)
        .build();

      const result = computeInsightsWithPersistence(reviews, persistedData);

      expect(result.persistedData.processedReviewIds).toContain('alice-new-1');
      expect(result.persistedData.processedReviewIds).toHaveLength(4);
    });
  });

  describe('cumulative metrics update', () => {
    it('should update cumulative metrics when new reviews arrive', () => {
      const existingReviews = createReviewsForDeveloper('alice', 5, {
        score: 7,
        blocking: 1,
        warnings: 2,
        suggestions: 3,
        duration: 60000,
      });
      const newReview = new ReviewStatsBuilder()
        .withId('alice-new')
        .withAssignedBy('alice')
        .withMrNumber(100)
        .withVerdict('ready')
        .withGrade('B')
        .withBlocking(0)
        .withWarnings(0)
        .withSuggestions(1)
        .withDuration(30000)
        .build();

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(5)
            .withJudgedReviewCount(5)
            .withReadyReviewCount(0)
            .withTotalBlocking(5)
            .withTotalWarnings(10)
            .withTotalSuggestions(15)
            .withTotalDuration(300000)
            .withTotalAdditions(0)
            .withTotalDeletions(0)
            .withDiffStatsReviewCount(0)
            .withRecentReviews(existingReviews)
            .build(),
        ])
        .withProcessedReviewIds(existingReviews.map((review) => review.id))
        .build();

      const allReviews = [...existingReviews, newReview];
      const result = computeInsightsWithPersistence(allReviews, persistedData);

      const aliceMetrics = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(aliceMetrics).toBeDefined();
      expect(aliceMetrics?.totalReviews).toBe(6);
      expect(aliceMetrics?.judgedReviewCount).toBe(6);
      expect(aliceMetrics?.readyReviewCount).toBe(1);
      expect(aliceMetrics?.totalBlocking).toBe(5);
      expect(aliceMetrics?.totalWarnings).toBe(10);
      expect(aliceMetrics?.totalSuggestions).toBe(16);
      expect(aliceMetrics?.totalDuration).toBe(330000);
    });

    it('should not count an unjudged review in the readiness accumulators', () => {
      const existingReviews = createReviewsForDeveloper('alice', 5, { score: 7 });
      const newReview = new ReviewStatsBuilder()
        .withId('alice-null-score')
        .withAssignedBy('alice')
        .withMrNumber(100)
        .withScore(null)
        .build();

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(5)
            .withJudgedReviewCount(5)
            .withReadyReviewCount(2)
            .withRecentReviews(existingReviews)
            .build(),
        ])
        .withProcessedReviewIds(existingReviews.map((review) => review.id))
        .build();

      const allReviews = [...existingReviews, newReview];
      const result = computeInsightsWithPersistence(allReviews, persistedData);

      const aliceMetrics = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(aliceMetrics?.totalReviews).toBe(6);
      expect(aliceMetrics?.judgedReviewCount).toBe(5);
      expect(aliceMetrics?.readyReviewCount).toBe(2);
    });
  });

  describe('readiness accumulators migration', () => {
    it('should seed the readiness accumulators from the recent reviews of a legacy developer', () => {
      const recentReviews = [
        ...createReviewsForDeveloper('alice', 3, { verdict: 'ready', grade: 'A' }),
        new ReviewStatsBuilder()
          .withId('alice-changes')
          .withAssignedBy('alice')
          .withVerdict('changes')
          .withGrade('C')
          .build(),
        new ReviewStatsBuilder()
          .withId('alice-unjudged')
          .withAssignedBy('alice')
          .withScore(null)
          .build(),
      ];
      const legacyDeveloper = new PersistedDeveloperMetricsBuilder()
        .withDeveloperName('alice')
        .withTotalReviews(40)
        .withoutJudgedReviewCount()
        .withoutReadyReviewCount()
        .withTotalScore(300)
        .withScoredReviewCount(38)
        .withRecentReviews(recentReviews)
        .build();
      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([legacyDeveloper])
        .withProcessedReviewIds(recentReviews.map((review) => review.id))
        .build();

      const result = computeInsightsWithPersistence([], persistedData);

      const alice = result.persistedData.developers[0];
      expect(alice.judgedReviewCount).toBe(4);
      expect(alice.readyReviewCount).toBe(3);
      expect(alice).not.toHaveProperty('totalScore');
      expect(alice).not.toHaveProperty('scoredReviewCount');
    });

    it('should add a new review on top of the seeded accumulators', () => {
      const recentReviews = createReviewsForDeveloper('alice', 5, {
        verdict: 'changes',
        grade: 'C',
      });
      const legacyDeveloper = new PersistedDeveloperMetricsBuilder()
        .withDeveloperName('alice')
        .withTotalReviews(5)
        .withoutJudgedReviewCount()
        .withoutReadyReviewCount()
        .withTotalScore(35)
        .withScoredReviewCount(5)
        .withRecentReviews(recentReviews)
        .build();
      const newReview = new ReviewStatsBuilder()
        .withId('alice-new')
        .withAssignedBy('alice')
        .withVerdict('ready')
        .withGrade('A')
        .build();
      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([legacyDeveloper])
        .withProcessedReviewIds(recentReviews.map((review) => review.id))
        .build();

      const result = computeInsightsWithPersistence([...recentReviews, newReview], persistedData);

      const alice = result.persistedData.developers[0];
      expect(alice.judgedReviewCount).toBe(6);
      expect(alice.readyReviewCount).toBe(1);
    });

    it('should keep the accumulators of a developer that already has them', () => {
      const developer = new PersistedDeveloperMetricsBuilder()
        .withDeveloperName('alice')
        .withJudgedReviewCount(30)
        .withReadyReviewCount(21)
        .withRecentReviews(
          createReviewsForDeveloper('alice', 5, { verdict: 'changes', grade: 'C' }),
        )
        .build();

      const result = computeInsightsWithPersistence(
        [],
        new PersistedInsightsDataBuilder().withDevelopers([developer]).build(),
      );

      const alice = result.persistedData.developers[0];
      expect(alice.judgedReviewCount).toBe(30);
      expect(alice.readyReviewCount).toBe(21);
    });

    it('should read the quality strength from the cumulative ready rate', () => {
      const developer = new PersistedDeveloperMetricsBuilder()
        .withDeveloperName('alice')
        .withTotalReviews(50)
        .withJudgedReviewCount(50)
        .withReadyReviewCount(50)
        .withTotalBlocking(0)
        .withTotalWarnings(0)
        .withRecentReviews(
          createReviewsForDeveloper('alice', 5, {
            verdict: 'changes',
            grade: 'C',
            blocking: 0,
            warnings: 0,
          }),
        )
        .build();

      const result = computeInsightsWithPersistence(
        [],
        new PersistedInsightsDataBuilder().withDevelopers([developer]).build(),
      );

      const qualityStrength = result.developerInsights[0].insightDescriptions.find(
        (description) => description.category === 'quality' && description.type === 'strength',
      );
      expect(qualityStrength).toEqual({
        category: 'quality',
        type: 'strength',
        descriptionKey: 'insight.quality.highReadiness',
        params: { readyRate: 100, teamReadyRate: 60, percent: 67 },
      });
      expect(result.developerInsights[0].metrics.firstReviewQualityRate).toBe(0);
    });
  });

  describe('recent reviews window', () => {
    it('should keep only last 20 recent reviews per developer', () => {
      const existingReviews = Array.from({ length: 19 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`alice-${index}`)
          .withAssignedBy('alice')
          .withMrNumber(index + 1)
          .withScore(7)
          .withTimestamp(new Date(2024, 0, index + 1).toISOString())
          .build(),
      );
      const newReviews = Array.from({ length: 3 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`alice-new-${index}`)
          .withAssignedBy('alice')
          .withMrNumber(100 + index)
          .withScore(8)
          .withTimestamp(new Date(2024, 6, index + 1).toISOString())
          .build(),
      );

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(19)
            .withJudgedReviewCount(19)
            .withReadyReviewCount(0)
            .withRecentReviews(existingReviews)
            .build(),
        ])
        .withProcessedReviewIds(existingReviews.map((review) => review.id))
        .build();

      const allReviews = [...existingReviews, ...newReviews];
      const result = computeInsightsWithPersistence(allReviews, persistedData);

      const aliceMetrics = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(aliceMetrics?.recentReviews).toHaveLength(20);
      expect(aliceMetrics?.recentReviews.some((review) => review.id === 'alice-new-2')).toBe(true);
    });
  });

  describe('developer crossing threshold', () => {
    it('should include developer in insights once they cross 5-review threshold', () => {
      const existingReviews = createReviewsForDeveloper('alice', 4, { score: 7 });
      const newReview = new ReviewStatsBuilder()
        .withId('alice-5th')
        .withAssignedBy('alice')
        .withMrNumber(100)
        .withScore(8)
        .build();

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(4)
            .withJudgedReviewCount(4)
            .withReadyReviewCount(0)
            .withTotalBlocking(4)
            .withTotalWarnings(8)
            .withTotalSuggestions(12)
            .withTotalDuration(240000)
            .withTotalAdditions(0)
            .withTotalDeletions(0)
            .withDiffStatsReviewCount(0)
            .withRecentReviews(existingReviews)
            .build(),
        ])
        .withProcessedReviewIds(existingReviews.map((review) => review.id))
        .build();

      const allReviews = [...existingReviews, newReview];
      const result = computeInsightsWithPersistence(allReviews, persistedData);

      expect(result.developerInsights).toHaveLength(1);
      expect(result.developerInsights[0].developerName).toBe('alice');
      expect(result.persistedData.developers[0].totalReviews).toBe(5);
    });
  });

  describe('preserving historical data', () => {
    it('should preserve cumulative data even when current reviews are empty', () => {
      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(20)
            .withJudgedReviewCount(20)
            .withReadyReviewCount(12)
            .withTotalBlocking(10)
            .withTotalWarnings(20)
            .withTotalSuggestions(30)
            .withTotalDuration(1200000)
            .withTotalAdditions(5000)
            .withTotalDeletions(1000)
            .withDiffStatsReviewCount(15)
            .withRecentReviews(createReviewsForDeveloper('alice', 15, { score: 8 }))
            .build(),
        ])
        .withProcessedReviewIds(Array.from({ length: 20 }, (_, index) => `old-${index}`))
        .build();

      const result = computeInsightsWithPersistence([], persistedData);

      const aliceMetrics = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(aliceMetrics?.totalReviews).toBe(20);
      expect(aliceMetrics?.judgedReviewCount).toBe(20);
      expect(aliceMetrics?.readyReviewCount).toBe(12);
      expect(result.developerInsights).toHaveLength(1);
      expect(result.developerInsights[0].developerName).toBe('alice');
    });
  });

  describe('correct averages from cumulative data', () => {
    it('should compute averages from the cumulative accumulators', () => {
      const recentReviews = createReviewsForDeveloper('alice', 10, { score: 8 });

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(50)
            .withJudgedReviewCount(50)
            .withReadyReviewCount(30)
            .withTotalBlocking(25)
            .withTotalWarnings(50)
            .withTotalSuggestions(75)
            .withTotalDuration(3000000)
            .withTotalAdditions(10000)
            .withTotalDeletions(2000)
            .withDiffStatsReviewCount(40)
            .withRecentReviews(recentReviews)
            .build(),
        ])
        .withProcessedReviewIds(Array.from({ length: 50 }, (_, index) => `old-${index}`))
        .build();

      const result = computeInsightsWithPersistence([], persistedData);

      expect(result.developerInsights).toHaveLength(1);
      const alice = result.developerInsights[0];
      expect(alice.overallLevel).toBeGreaterThanOrEqual(1);
      expect(alice.overallLevel).toBeLessThanOrEqual(10);
    });
  });

  describe('new developer appearing', () => {
    it('should add new developer to persisted data', () => {
      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(10)
            .withRecentReviews(createReviewsForDeveloper('alice', 10, { score: 7 }))
            .build(),
        ])
        .withProcessedReviewIds(Array.from({ length: 10 }, (_, index) => `alice-${index}`))
        .build();

      const bobReviews = createReviewsForDeveloper('bob', 3, { score: 8 });
      const result = computeInsightsWithPersistence(bobReviews, persistedData);

      const bobMetrics = result.persistedData.developers.find(
        (developer) => developer.developerName === 'bob',
      );
      expect(bobMetrics).toBeDefined();
      expect(bobMetrics?.totalReviews).toBe(3);
    });
  });

  describe('reviews without assignedBy', () => {
    it('should skip reviews without assignedBy when updating metrics', () => {
      const review = new ReviewStatsBuilder()
        .withId('no-author')
        .withoutAssignedBy()
        .withScore(7)
        .build();

      const result = computeInsightsWithPersistence([review], null);

      expect(result.persistedData.developers).toHaveLength(0);
      expect(result.persistedData.processedReviewIds).toContain('no-author');
    });
  });

  describe('valid persisted data for saving', () => {
    it('should return valid PersistedInsightsData structure', () => {
      const reviews = createReviewsForDeveloper('alice', 6, { score: 8 });

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.persistedData.developers).toBeDefined();
      expect(Array.isArray(result.persistedData.developers)).toBe(true);
      expect(result.persistedData.processedReviewIds).toBeDefined();
      expect(Array.isArray(result.persistedData.processedReviewIds)).toBe(true);
      expect(result.persistedData.lastUpdated).toBeDefined();
      expect(typeof result.persistedData.lastUpdated).toBe('string');
    });
  });

  describe('diffStats tracking', () => {
    it('should track diffStats in cumulative metrics', () => {
      const reviews = createReviewsForDeveloper('alice', 5, {
        score: 8,
        diffStats: { commitsCount: 3, additions: 200, deletions: 50 },
      });

      const result = computeInsightsWithPersistence(reviews, null);

      const aliceMetrics = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(aliceMetrics?.totalAdditions).toBe(1000);
      expect(aliceMetrics?.totalDeletions).toBe(250);
      expect(aliceMetrics?.diffStatsReviewCount).toBe(5);
    });

    it('should report zero average additions/deletions when no diffStats were ever recorded', () => {
      const reviews = createReviewsForDeveloper('alice', 6, {
        score: 8,
        diffStats: null,
      });

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toHaveLength(1);
      const alice = result.developerInsights[0];
      expect(alice.metrics.averageAdditions).toBe(0);
      expect(alice.metrics.averageDeletions).toBe(0);
    });

    it('should compute non-zero average additions/deletions from cumulative diffStats', () => {
      const reviews = createReviewsForDeveloper('alice', 6, {
        score: 8,
        diffStats: { commitsCount: 2, additions: 300, deletions: 100 },
      });

      const result = computeInsightsWithPersistence(reviews, null);

      const alice = result.developerInsights[0];
      expect(alice.metrics.averageAdditions).toBe(300);
      expect(alice.metrics.averageDeletions).toBe(100);
    });
  });

  describe('diffStats reconciliation from retained window (backfill recovery)', () => {
    const windowReviews = [
      new ReviewStatsBuilder()
        .withId('alice-r1')
        .withAssignedBy('alice')
        .withMrNumber(1)
        .withScore(8)
        .withDiffStats({ commitsCount: 2, additions: 100, deletions: 20 })
        .build(),
      new ReviewStatsBuilder()
        .withId('alice-r2')
        .withAssignedBy('alice')
        .withMrNumber(2)
        .withScore(8)
        .withDiffStats({ commitsCount: 1, additions: 50, deletions: 10 })
        .build(),
    ];

    function persistedWithStaleDiffStats() {
      const staleRecentReviews = windowReviews.map((review) => ({ ...review, diffStats: null }));
      return new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(2)
            .withTotalAdditions(0)
            .withTotalDeletions(0)
            .withDiffStatsReviewCount(0)
            .withRecentReviews(staleRecentReviews)
            .build(),
        ])
        .withProcessedReviewIds(['alice-r1', 'alice-r2'])
        .build();
    }

    it('recomputes per-developer diffStats totals from the window even when reviews were already processed', () => {
      const result = computeInsightsWithPersistence(windowReviews, persistedWithStaleDiffStats());

      const alice = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(alice?.totalAdditions).toBe(150);
      expect(alice?.totalDeletions).toBe(30);
      expect(alice?.diffStatsReviewCount).toBe(2);
    });

    it('refreshes recentReviews diffStats from the window', () => {
      const result = computeInsightsWithPersistence(windowReviews, persistedWithStaleDiffStats());

      const alice = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(alice?.recentReviews.every((review) => review.diffStats !== null)).toBe(true);
    });

    it('does not wipe persisted diffStats when the window is empty', () => {
      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(20)
            .withTotalAdditions(5000)
            .withTotalDeletions(1000)
            .withDiffStatsReviewCount(15)
            .withRecentReviews(createReviewsForDeveloper('alice', 15, { score: 8 }))
            .build(),
        ])
        .withProcessedReviewIds(Array.from({ length: 20 }, (_, index) => `old-${index}`))
        .build();

      const result = computeInsightsWithPersistence([], persistedData);

      const alice = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(alice?.totalAdditions).toBe(5000);
      expect(alice?.totalDeletions).toBe(1000);
      expect(alice?.diffStatsReviewCount).toBe(15);
    });

    it('leaves a developer untouched when none of their reviews are in the window', () => {
      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('bob')
            .withTotalReviews(5)
            .withTotalAdditions(800)
            .withTotalDeletions(200)
            .withDiffStatsReviewCount(5)
            .withRecentReviews(createReviewsForDeveloper('bob', 5, { score: 7 }))
            .build(),
        ])
        .withProcessedReviewIds(Array.from({ length: 5 }, (_, index) => `bob-old-${index}`))
        .build();

      const result = computeInsightsWithPersistence(windowReviews, persistedData);

      const bob = result.persistedData.developers.find(
        (developer) => developer.developerName === 'bob',
      );
      expect(bob?.totalAdditions).toBe(800);
      expect(bob?.diffStatsReviewCount).toBe(5);
    });
  });

  describe('aiInsights preservation', () => {
    it('should default aiInsights to null and reviewCountAtAiGeneration to 0 on first run', () => {
      const reviews = createReviewsForDeveloper('alice', 6, { score: 8 });

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.persistedData.aiInsights).toBeNull();
      expect(result.persistedData.reviewCountAtAiGeneration).toBe(0);
    });

    it('should preserve existing aiInsights and reviewCountAtAiGeneration', () => {
      const recentReviews = createReviewsForDeveloper('alice', 6, { score: 8 });
      const aiInsights = {
        developers: [
          {
            developerName: 'alice',
            title: 'Architect',
            titleExplanation: 'Strong design',
            strengths: ['quality'],
            weaknesses: [],
            recommendations: ['keep going'],
            summary: 'Solid contributor',
          },
        ],
        team: {
          summary: 'Healthy team',
          strengths: ['velocity'],
          weaknesses: [],
          recommendations: ['document more'],
          dynamics: 'collaborative',
        },
        generatedAt: '2024-01-10T08:00:00Z',
      };

      const persistedData = new PersistedInsightsDataBuilder()
        .withDevelopers([
          new PersistedDeveloperMetricsBuilder()
            .withDeveloperName('alice')
            .withTotalReviews(6)
            .withRecentReviews(recentReviews)
            .build(),
        ])
        .withProcessedReviewIds(recentReviews.map((review) => review.id))
        .withAiInsights(aiInsights)
        .withReviewCountAtAiGeneration(6)
        .build();

      const result = computeInsightsWithPersistence([], persistedData);

      expect(result.persistedData.aiInsights).toEqual(aiInsights);
      expect(result.persistedData.reviewCountAtAiGeneration).toBe(6);
    });
  });

  describe('strength and weakness descriptions', () => {
    it('should generate strength descriptions for a high-performing single developer', () => {
      const reviews = createReviewsForDeveloper('star', 8, {
        score: 10,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        duration: 5000,
        diffStats: { commitsCount: 4, additions: 500, deletions: 200 },
      });

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toHaveLength(1);
      const star = result.developerInsights[0];
      expect(star.strengths.length).toBeGreaterThan(0);
      const strengthDescriptions = star.insightDescriptions.filter(
        (description) => description.type === 'strength',
      );
      expect(strengthDescriptions.length).toBeGreaterThan(0);
      for (const description of strengthDescriptions) {
        expect(description.descriptionKey).toMatch(/^insight\./);
      }
    });

    it('should generate weakness descriptions for a low-performing single developer', () => {
      const reviews = createReviewsForDeveloper('struggler', 8, {
        score: 2,
        blocking: 5,
        warnings: 8,
        suggestions: 10,
        duration: 600000,
        diffStats: { commitsCount: 1, additions: 5, deletions: 1 },
      });

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toHaveLength(1);
      const struggler = result.developerInsights[0];
      expect(struggler.weaknesses.length).toBeGreaterThan(0);
      const weaknessDescriptions = struggler.insightDescriptions.filter(
        (description) => description.type === 'weakness',
      );
      expect(weaknessDescriptions.length).toBeGreaterThan(0);
      for (const description of weaknessDescriptions) {
        expect(description.descriptionKey).toMatch(/^insight\./);
      }
    });
  });

  describe('trend-based strength descriptions', () => {
    it('should emit an improving-trend description when a strength category has level below 7 and an improving trend', () => {
      const recentReviews = Array.from({ length: 20 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`alice-${index}`)
          .withAssignedBy('alice')
          .withMrNumber(index + 1)
          .withVerdict(index < 10 ? 'changes' : 'ready')
          .withGrade(index < 10 ? 'D' : 'B')
          .withBlocking(1)
          .withWarnings(2)
          .withSuggestions(3)
          .withDuration(120000)
          .withTimestamp(new Date(2024, 0, index + 1).toISOString())
          .withDiffStats(null)
          .build(),
      );

      const result = computeInsightsWithPersistence(recentReviews, null);

      expect(result.developerInsights).toHaveLength(1);
      const alice = result.developerInsights[0];
      expect(alice.categoryLevels.quality.trend).toBe('improving');
      expect(alice.categoryLevels.quality.level).toBeLessThan(7);
      expect(alice.strengths).toContain('quality');

      const qualityDescription = alice.insightDescriptions.find(
        (description) => description.category === 'quality' && description.type === 'strength',
      );
      expect(qualityDescription?.descriptionKey).toBe('insight.quality.improving');
      expect(qualityDescription?.params).toEqual({});
    });
  });

  describe('code volume grade correlation', () => {
    it('should compute a non-zero correlation when both grade and volume vary across recent reviews', () => {
      const varyingData = [
        { grade: 'D', additions: 100, deletions: 20 },
        { grade: 'B', additions: 300, deletions: 60 },
        { grade: 'A', additions: 500, deletions: 100 },
        { grade: 'C', additions: 200, deletions: 40 },
        { grade: 'B', additions: 400, deletions: 80 },
      ] as const;
      const reviews = varyingData.map((data, index) =>
        new ReviewStatsBuilder()
          .withId(`alice-corr-${index}`)
          .withAssignedBy('alice')
          .withMrNumber(index + 1)
          .withVerdict('changes')
          .withGrade(data.grade)
          .withBlocking(0)
          .withWarnings(1)
          .withSuggestions(2)
          .withDuration(60000)
          .withTimestamp(new Date(2024, 0, index + 1).toISOString())
          .withDiffStats(
            new DiffStatsBuilder()
              .withAdditions(data.additions)
              .withDeletions(data.deletions)
              .build(),
          )
          .build(),
      );

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toHaveLength(1);
      const alice = result.developerInsights[0];
      expect(alice.categoryLevels.codeVolume.level).toBe(9);
    });

    it('should fall back to zero correlation when volume has no variance (zero denominator)', () => {
      const constantVolume = new DiffStatsBuilder().withAdditions(100).withDeletions(20).build();
      const grades = ['D', 'C', 'A', 'D', 'C'] as const;
      const reviews = grades.map((grade, index) =>
        new ReviewStatsBuilder()
          .withId(`bob-flat-${index}`)
          .withAssignedBy('bob')
          .withMrNumber(index + 1)
          .withVerdict('changes')
          .withGrade(grade)
          .withBlocking(0)
          .withWarnings(1)
          .withSuggestions(2)
          .withDuration(60000)
          .withTimestamp(new Date(2024, 0, index + 1).toISOString())
          .withDiffStats(constantVolume)
          .build(),
      );

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toHaveLength(1);
      const bob = result.developerInsights[0];
      expect(bob.categoryLevels.codeVolume.level).toBe(3);
    });
  });

  describe('multiple developers (team metrics)', () => {
    it('should compute team metrics across developers instead of absolute benchmarks', () => {
      const aliceReviews = createReviewsForDeveloper('alice', 6, {
        score: 9,
        blocking: 0,
        warnings: 1,
        duration: 30000,
        diffStats: { commitsCount: 3, additions: 300, deletions: 100 },
      });
      const bobReviews = createReviewsForDeveloper('bob', 6, {
        score: 4,
        blocking: 3,
        warnings: 5,
        duration: 300000,
        diffStats: { commitsCount: 1, additions: 20, deletions: 10 },
      });

      const result = computeInsightsWithPersistence([...aliceReviews, ...bobReviews], null);

      expect(result.developerInsights).toHaveLength(2);
      const names = result.developerInsights.map((insight) => insight.developerName);
      expect(names).toContain('alice');
      expect(names).toContain('bob');
    });
  });
});
