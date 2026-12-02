import { describe, it, expect } from 'vitest';

import { teamInsightSchema } from '@/modules/statistics-insights/entities/insight/teamInsight.schema.js';
import { TeamInsightBuilder } from '@/tests/builders/teamInsight.builder.js';

describe('TeamInsight schema', () => {
  it('should validate a complete team insight', () => {
    const insight = new TeamInsightBuilder().build();

    const result = teamInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
  });

  it('should require developer count', () => {
    const insight = new TeamInsightBuilder().build();
    const { developerCount: _, ...withoutCount } = insight;

    const result = teamInsightSchema.safeParse(withoutCount);

    expect(result.success).toBe(false);
  });

  it('should accept empty strengths and weaknesses arrays', () => {
    const insight = new TeamInsightBuilder().withStrengths([]).withWeaknesses([]).build();

    const result = teamInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
  });

  it('should validate strengths contain valid categories', () => {
    const insight = { ...new TeamInsightBuilder().build(), strengths: ['invalid'] };

    const result = teamInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should validate average levels are between 1 and 10', () => {
    const insight = new TeamInsightBuilder()
      .withAverageLevels({
        quality: 11,
        responsiveness: 5,
        codeVolume: 5,
        iteration: 5,
      })
      .build();

    const result = teamInsightSchema.safeParse(insight);

    expect(result.success).toBe(false);
  });

  it('should accept empty tips array', () => {
    const insight = new TeamInsightBuilder().withTips([]).build();

    const result = teamInsightSchema.safeParse(insight);

    expect(result.success).toBe(true);
  });

  it('should require total review count', () => {
    const insight = new TeamInsightBuilder().build();
    const { totalReviewCount: _, ...withoutTotal } = insight;

    const result = teamInsightSchema.safeParse(withoutTotal);

    expect(result.success).toBe(false);
  });
});
