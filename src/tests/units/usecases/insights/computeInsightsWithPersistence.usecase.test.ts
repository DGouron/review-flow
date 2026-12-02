import { describe, it, expect } from 'vitest';

import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import { computeDeveloperInsights } from '@/modules/statistics-insights/usecases/insights/computeDeveloperInsights.usecase.js';
import { computeInsightsWithPersistence } from '@/modules/statistics-insights/usecases/insights/computeInsightsWithPersistence.usecase.js';
import { computeTeamInsights } from '@/modules/statistics-insights/usecases/insights/computeTeamInsights.usecase.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import {
  PersistedInsightsDataFactory,
  PersistedDeveloperMetricsFactory,
} from '@/tests/factories/persistedInsightsData.factory.js';
import { ReviewStatsFactory } from '@/tests/factories/projectStats.factory.js';

function createReviewsForDeveloper(
  developerName: string,
  count: number,
  overrides: Partial<ReviewStats> = {},
): ReviewStats[] {
  return Array.from({ length: count }, (_, index) =>
    ReviewStatsFactory.create({
      id: `${developerName}-${index}`,
      assignedBy: developerName,
      mrNumber: index + 1,
      timestamp: new Date(2024, 0, index + 1).toISOString(),
      ...overrides,
    }),
  );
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
        ReviewStatsFactory.create({ id: 'r1', assignedBy: undefined }),
        ReviewStatsFactory.create({ id: 'r2', assignedBy: undefined }),
      ];

      const result = computeInsightsWithPersistence(reviews, null);

      expect(result.developerInsights).toEqual([]);
    });
  });

  describe('identifying new reviews', () => {
    it('should only process reviews not in processedReviewIds', () => {
      const reviews = [
        ...createReviewsForDeveloper('alice', 3, { score: 8 }),
        ReviewStatsFactory.create({
          id: 'alice-new-1',
          assignedBy: 'alice',
          mrNumber: 100,
          score: 9,
        }),
      ];
      const existingIds = reviews.slice(0, 3).map((review) => review.id);

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 3,
            judgedReviewCount: 3,
            readyReviewCount: 0,
            totalBlocking: 3,
            totalWarnings: 6,
            totalSuggestions: 9,
            totalDuration: 180000,
            totalAdditions: 0,
            totalDeletions: 0,
            diffStatsReviewCount: 0,
            recentReviews: reviews.slice(0, 3),
          }),
        ],
        processedReviewIds: existingIds,
      });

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
      const newReview = ReviewStatsFactory.create({
        id: 'alice-new',
        assignedBy: 'alice',
        mrNumber: 100,
        verdict: 'ready',
        grade: 'B',
        blocking: 0,
        warnings: 0,
        suggestions: 1,
        duration: 30000,
      });

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 5,
            judgedReviewCount: 5,
            readyReviewCount: 0,
            totalBlocking: 5,
            totalWarnings: 10,
            totalSuggestions: 15,
            totalDuration: 300000,
            totalAdditions: 0,
            totalDeletions: 0,
            diffStatsReviewCount: 0,
            recentReviews: existingReviews,
          }),
        ],
        processedReviewIds: existingReviews.map((review) => review.id),
      });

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
      const newReview = ReviewStatsFactory.create({
        id: 'alice-null-score',
        assignedBy: 'alice',
        mrNumber: 100,
        score: null,
      });

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 5,
            judgedReviewCount: 5,
            readyReviewCount: 2,
            recentReviews: existingReviews,
          }),
        ],
        processedReviewIds: existingReviews.map((review) => review.id),
      });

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
        ReviewStatsFactory.create({
          id: 'alice-changes',
          assignedBy: 'alice',
          verdict: 'changes',
          grade: 'C',
        }),
        ReviewStatsFactory.create({ id: 'alice-unjudged', assignedBy: 'alice', score: null }),
      ];
      const legacyDeveloper = PersistedDeveloperMetricsFactory.create({
        developerName: 'alice',
        totalReviews: 40,
        judgedReviewCount: undefined,
        readyReviewCount: undefined,
        totalScore: 300,
        scoredReviewCount: 38,
        recentReviews,
      });
      const persistedData = PersistedInsightsDataFactory.withDevelopers(
        [legacyDeveloper],
        recentReviews.map((review) => review.id),
      );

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
      const legacyDeveloper = PersistedDeveloperMetricsFactory.create({
        developerName: 'alice',
        totalReviews: 5,
        judgedReviewCount: undefined,
        readyReviewCount: undefined,
        totalScore: 35,
        scoredReviewCount: 5,
        recentReviews,
      });
      const newReview = ReviewStatsFactory.create({
        id: 'alice-new',
        assignedBy: 'alice',
        verdict: 'ready',
        grade: 'A',
      });
      const persistedData = PersistedInsightsDataFactory.withDevelopers(
        [legacyDeveloper],
        recentReviews.map((review) => review.id),
      );

      const result = computeInsightsWithPersistence([...recentReviews, newReview], persistedData);

      const alice = result.persistedData.developers[0];
      expect(alice.judgedReviewCount).toBe(6);
      expect(alice.readyReviewCount).toBe(1);
    });

    it('should keep the accumulators of a developer that already has them', () => {
      const developer = PersistedDeveloperMetricsFactory.create({
        developerName: 'alice',
        judgedReviewCount: 30,
        readyReviewCount: 21,
        recentReviews: createReviewsForDeveloper('alice', 5, { verdict: 'changes', grade: 'C' }),
      });

      const result = computeInsightsWithPersistence(
        [],
        PersistedInsightsDataFactory.withDevelopers([developer]),
      );

      const alice = result.persistedData.developers[0];
      expect(alice.judgedReviewCount).toBe(30);
      expect(alice.readyReviewCount).toBe(21);
    });

    it('should read the quality strength from the cumulative ready rate', () => {
      const developer = PersistedDeveloperMetricsFactory.create({
        developerName: 'alice',
        totalReviews: 50,
        judgedReviewCount: 50,
        readyReviewCount: 50,
        totalBlocking: 0,
        totalWarnings: 0,
        recentReviews: createReviewsForDeveloper('alice', 5, {
          verdict: 'changes',
          grade: 'C',
          blocking: 0,
          warnings: 0,
        }),
      });

      const result = computeInsightsWithPersistence(
        [],
        PersistedInsightsDataFactory.withDevelopers([developer]),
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
        ReviewStatsFactory.create({
          id: `alice-${index}`,
          assignedBy: 'alice',
          mrNumber: index + 1,
          score: 7,
          timestamp: new Date(2024, 0, index + 1).toISOString(),
        }),
      );
      const newReviews = Array.from({ length: 3 }, (_, index) =>
        ReviewStatsFactory.create({
          id: `alice-new-${index}`,
          assignedBy: 'alice',
          mrNumber: 100 + index,
          score: 8,
          timestamp: new Date(2024, 6, index + 1).toISOString(),
        }),
      );

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 19,
            judgedReviewCount: 19,
            readyReviewCount: 0,
            recentReviews: existingReviews,
          }),
        ],
        processedReviewIds: existingReviews.map((review) => review.id),
      });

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
      const newReview = ReviewStatsFactory.create({
        id: 'alice-5th',
        assignedBy: 'alice',
        mrNumber: 100,
        score: 8,
      });

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 4,
            judgedReviewCount: 4,
            readyReviewCount: 0,
            totalBlocking: 4,
            totalWarnings: 8,
            totalSuggestions: 12,
            totalDuration: 240000,
            totalAdditions: 0,
            totalDeletions: 0,
            diffStatsReviewCount: 0,
            recentReviews: existingReviews,
          }),
        ],
        processedReviewIds: existingReviews.map((review) => review.id),
      });

      const allReviews = [...existingReviews, newReview];
      const result = computeInsightsWithPersistence(allReviews, persistedData);

      expect(result.developerInsights).toHaveLength(1);
      expect(result.developerInsights[0].developerName).toBe('alice');
      expect(result.persistedData.developers[0].totalReviews).toBe(5);
    });
  });

  describe('preserving historical data', () => {
    it('should preserve cumulative data even when current reviews are empty', () => {
      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 20,
            judgedReviewCount: 20,
            readyReviewCount: 12,
            totalBlocking: 10,
            totalWarnings: 20,
            totalSuggestions: 30,
            totalDuration: 1200000,
            totalAdditions: 5000,
            totalDeletions: 1000,
            diffStatsReviewCount: 15,
            recentReviews: createReviewsForDeveloper('alice', 15, { score: 8 }),
          }),
        ],
        processedReviewIds: Array.from({ length: 20 }, (_, index) => `old-${index}`),
      });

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

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 50,
            judgedReviewCount: 50,
            readyReviewCount: 30,
            totalBlocking: 25,
            totalWarnings: 50,
            totalSuggestions: 75,
            totalDuration: 3000000,
            totalAdditions: 10000,
            totalDeletions: 2000,
            diffStatsReviewCount: 40,
            recentReviews,
          }),
        ],
        processedReviewIds: Array.from({ length: 50 }, (_, index) => `old-${index}`),
      });

      const result = computeInsightsWithPersistence([], persistedData);

      expect(result.developerInsights).toHaveLength(1);
      const alice = result.developerInsights[0];
      expect(alice.overallLevel).toBeGreaterThanOrEqual(1);
      expect(alice.overallLevel).toBeLessThanOrEqual(10);
    });
  });

  describe('new developer appearing', () => {
    it('should add new developer to persisted data', () => {
      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 10,
            recentReviews: createReviewsForDeveloper('alice', 10, { score: 7 }),
          }),
        ],
        processedReviewIds: Array.from({ length: 10 }, (_, index) => `alice-${index}`),
      });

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
      const review = ReviewStatsFactory.create({
        id: 'no-author',
        assignedBy: undefined,
        score: 7,
      });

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
      ReviewStatsFactory.create({
        id: 'alice-r1',
        assignedBy: 'alice',
        mrNumber: 1,
        score: 8,
        diffStats: { commitsCount: 2, additions: 100, deletions: 20 },
      }),
      ReviewStatsFactory.create({
        id: 'alice-r2',
        assignedBy: 'alice',
        mrNumber: 2,
        score: 8,
        diffStats: { commitsCount: 1, additions: 50, deletions: 10 },
      }),
    ];

    function persistedWithStaleDiffStats() {
      const staleRecentReviews = windowReviews.map((review) => ({ ...review, diffStats: null }));
      return PersistedInsightsDataFactory.withDevelopers(
        [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 2,
            totalAdditions: 0,
            totalDeletions: 0,
            diffStatsReviewCount: 0,
            recentReviews: staleRecentReviews,
          }),
        ],
        ['alice-r1', 'alice-r2'],
      );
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
      const persistedData = PersistedInsightsDataFactory.withDevelopers(
        [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 20,
            totalAdditions: 5000,
            totalDeletions: 1000,
            diffStatsReviewCount: 15,
            recentReviews: createReviewsForDeveloper('alice', 15, { score: 8 }),
          }),
        ],
        Array.from({ length: 20 }, (_, index) => `old-${index}`),
      );

      const result = computeInsightsWithPersistence([], persistedData);

      const alice = result.persistedData.developers.find(
        (developer) => developer.developerName === 'alice',
      );
      expect(alice?.totalAdditions).toBe(5000);
      expect(alice?.totalDeletions).toBe(1000);
      expect(alice?.diffStatsReviewCount).toBe(15);
    });

    it('leaves a developer untouched when none of their reviews are in the window', () => {
      const persistedData = PersistedInsightsDataFactory.withDevelopers(
        [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'bob',
            totalReviews: 5,
            totalAdditions: 800,
            totalDeletions: 200,
            diffStatsReviewCount: 5,
            recentReviews: createReviewsForDeveloper('bob', 5, { score: 7 }),
          }),
        ],
        Array.from({ length: 5 }, (_, index) => `bob-old-${index}`),
      );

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

      const persistedData = PersistedInsightsDataFactory.create({
        developers: [
          PersistedDeveloperMetricsFactory.create({
            developerName: 'alice',
            totalReviews: 6,
            recentReviews,
          }),
        ],
        processedReviewIds: recentReviews.map((review) => review.id),
        aiInsights,
        reviewCountAtAiGeneration: 6,
      });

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
        ReviewStatsFactory.create({
          id: `alice-${index}`,
          assignedBy: 'alice',
          mrNumber: index + 1,
          verdict: index < 10 ? 'changes' : 'ready',
          grade: index < 10 ? 'D' : 'B',
          blocking: 1,
          warnings: 2,
          suggestions: 3,
          duration: 120000,
          timestamp: new Date(2024, 0, index + 1).toISOString(),
          diffStats: null,
        }),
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
        ReviewStatsFactory.create({
          id: `alice-corr-${index}`,
          assignedBy: 'alice',
          mrNumber: index + 1,
          verdict: 'changes',
          grade: data.grade,
          blocking: 0,
          warnings: 1,
          suggestions: 2,
          duration: 60000,
          timestamp: new Date(2024, 0, index + 1).toISOString(),
          diffStats: new DiffStatsBuilder()
            .withAdditions(data.additions)
            .withDeletions(data.deletions)
            .build(),
        }),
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
        ReviewStatsFactory.create({
          id: `bob-flat-${index}`,
          assignedBy: 'bob',
          mrNumber: index + 1,
          verdict: 'changes',
          grade,
          blocking: 0,
          warnings: 1,
          suggestions: 2,
          duration: 60000,
          timestamp: new Date(2024, 0, index + 1).toISOString(),
          diffStats: constantVolume,
        }),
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
