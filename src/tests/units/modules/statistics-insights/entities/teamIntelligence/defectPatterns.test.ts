import { describe, expect, it } from 'vitest';

import { computeDefectPatterns } from '@/modules/statistics-insights/entities/teamIntelligence/defectPatterns.js';
import { ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

const NOW = new Date('2026-11-30T12:00:00Z');
const DAY_MS = 86_400_000;

function daysAgoIso(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

describe('computeDefectPatterns', () => {
  it('aggregates blocking categories and oversized PRs with scopes, trends, and tailored preventive actions', () => {
    const mrs = [
      new TrackedMrBuilder()
        .withMrNumber(1)
        .withTitle('feat(checkout): card validation')
        .withTotalFollowups(2)
        .build(),
      new TrackedMrBuilder()
        .withMrNumber(2)
        .withTitle('fix(billing): invoice rounding')
        .withTotalFollowups(1)
        .build(),
    ];

    const reviews = [
      new ReviewStatsBuilder()
        .withId('r1')
        .withMrNumber(1)
        .withTimestamp(daysAgoIso(3))
        .withBlocking(3)
        .withDiffStats({ commitsCount: 4, additions: 500, deletions: 200 })
        .withCategoryBreakdown({
          security: 2,
          logic: 1,
          performance: 0,
          typeSafety: 0,
          style: 0,
          dependencies: 0,
        })
        .build(),
      new ReviewStatsBuilder()
        .withId('r2')
        .withMrNumber(2)
        .withTimestamp(daysAgoIso(20))
        .withBlocking(1)
        .withCategoryBreakdown({
          security: 1,
          logic: 0,
          performance: 0,
          typeSafety: 0,
          style: 0,
          dependencies: 0,
        })
        .build(),
    ];

    const patterns = computeDefectPatterns({
      reviews,
      mrs,
      appliedPatternIds: [],
      currentMaxDiffLines: 1200,
      now: NOW,
    });

    expect(patterns[0]?.id).toBe('security');
    expect(patterns[0]?.occurrences).toBe(3);
    expect(patterns[0]?.trend).toBe('rising');
    expect(patterns[0]?.affectedScopes).toEqual(['billing', 'checkout']);
    expect(patterns[0]?.preventiveAction.type).toBe('snippet');

    const oversized = patterns.find((pattern) => pattern.id === 'oversized-pr');
    expect(oversized?.applied).toBe(false);
    expect(oversized?.preventiveAction).toEqual({
      type: 'config-budget',
      labelKey: 'teamIntel.action.budget',
      suggestedMaxDiffLines: 600,
    });
  });

  it('marks oversized-pr as applied when currentMaxDiffLines is already <= 600', () => {
    const reviews = [
      new ReviewStatsBuilder()
        .withId('r1')
        .withMrNumber(10)
        .withTimestamp(daysAgoIso(2))
        .withBlocking(1)
        .withDiffStats({ commitsCount: 2, additions: 700, deletions: 0 })
        .build(),
    ];

    const patterns = computeDefectPatterns({
      reviews,
      mrs: [],
      appliedPatternIds: [],
      currentMaxDiffLines: 600,
      now: NOW,
    });

    const oversized = patterns.find((pattern) => pattern.id === 'oversized-pr');
    expect(oversized?.applied).toBe(true);
  });
});
