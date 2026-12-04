import { describe, it, expect } from 'vitest';

import { developerInsightSchema } from '@/modules/statistics-insights/entities/insight/developerInsight.schema.js';
import { DeveloperInsightBuilder } from '@/tests/builders/developerInsight.builder.js';

describe('DeveloperInsight schema', () => {
  it('should validate a complete developer insight', () => {
    const insight = new DeveloperInsightBuilder().build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
  });

  it('should require a developer name', () => {
    const insight = new DeveloperInsightBuilder().build();
    const { developerName: _, ...withoutName } = insight;

    const result = developerInsightSchema.safeParse(withoutName);

    expect(result.success).toBe(false);
  });

  it('should validate category levels are between 1 and 10', () => {
    const insight = new DeveloperInsightBuilder()
      .withCategoryLevels({
        quality: { level: 11, trend: 'stable' },
        responsiveness: { level: 5, trend: 'stable' },
        codeVolume: { level: 5, trend: 'stable' },
        iteration: { level: 5, trend: 'stable' },
      })
      .build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should validate category levels minimum is 1', () => {
    const insight = new DeveloperInsightBuilder()
      .withCategoryLevels({
        quality: { level: 0, trend: 'stable' },
        responsiveness: { level: 5, trend: 'stable' },
        codeVolume: { level: 5, trend: 'stable' },
        iteration: { level: 5, trend: 'stable' },
      })
      .build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should validate trend values', () => {
    const insight = {
      ...new DeveloperInsightBuilder().build(),
      categoryLevels: {
        quality: { level: 5, trend: 'invalid' },
        responsiveness: { level: 5, trend: 'stable' },
        codeVolume: { level: 5, trend: 'stable' },
        iteration: { level: 5, trend: 'stable' },
      },
    };

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should validate title is a known developer title', () => {
    const insight = { ...new DeveloperInsightBuilder().build(), title: 'unknown' };

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should accept insights with empty strengths and weaknesses', () => {
    const insight = new DeveloperInsightBuilder().withStrengths([]).withWeaknesses([]).build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
  });

  it('should validate overall level is between 1 and 10', () => {
    const insight = new DeveloperInsightBuilder().withOverallLevel(11).build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should require review count', () => {
    const insight = new DeveloperInsightBuilder().build();
    const { reviewCount: _, ...withoutCount } = insight;

    const result = developerInsightSchema.safeParse(withoutCount);

    expect(result.success).toBe(false);
  });

  it('should accept null for top priority', () => {
    const insight = new DeveloperInsightBuilder().withTopPriority(null).build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
  });

  it('should validate metrics field with raw developer numbers', () => {
    const insight = new DeveloperInsightBuilder()
      .withMetrics({
        averageBlocking: 0.1,
        averageWarnings: 1.4,
        averageDuration: 60000,
        totalFollowups: null,
        averageAdditions: 150,
        averageDeletions: 30,
        firstReviewQualityRate: 0.85,
      })
      .build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.metrics).toBeDefined();
      expect(result.data.metrics).not.toHaveProperty('averageScore');
      expect(result.data.metrics.averageBlocking).toBe(0.1);
      expect(result.data.metrics.firstReviewQualityRate).toBe(0.85);
    }
  });

  it('should validate insight descriptions with enriched context', () => {
    const insight = new DeveloperInsightBuilder()
      .withInsightDescriptions([
        {
          category: 'quality',
          type: 'strength',
          descriptionKey: 'insight.quality.highReadiness',
          params: { readyRate: 80, teamReadyRate: 60, percent: 33 },
        },
      ])
      .build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.insightDescriptions).toHaveLength(1);
      expect(result.data.insightDescriptions[0].category).toBe('quality');
      expect(result.data.insightDescriptions[0].type).toBe('strength');
      expect(result.data.insightDescriptions[0].descriptionKey).toBe(
        'insight.quality.highReadiness',
      );
    }
  });

  it('should accept empty insight descriptions array', () => {
    const insight = new DeveloperInsightBuilder().withInsightDescriptions([]).build();

    const result = developerInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.insightDescriptions).toEqual([]);
    }
  });
});
