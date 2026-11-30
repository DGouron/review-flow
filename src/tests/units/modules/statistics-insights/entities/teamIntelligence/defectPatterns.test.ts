import { describe, expect, it } from 'vitest';

import { computeDefectPatterns } from '@/modules/statistics-insights/entities/teamIntelligence/defectPatterns.js';
import { ReviewStatsFactory } from '@/tests/factories/projectStats.factory.js';
import { TrackedMrFactory } from '@/tests/factories/trackedMr.factory.js';

const NOW = new Date('2026-11-30T12:00:00Z');
const DAY_MS = 86_400_000;

function daysAgoIso(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

describe('computeDefectPatterns', () => {
  it('aggregates blocking categories and oversized PRs with scopes, trends, and tailored preventive actions', () => {
    const mrs = [
      TrackedMrFactory.create({
        mrNumber: 1,
        title: 'feat(checkout): card validation',
        totalFollowups: 2,
      }),
      TrackedMrFactory.create({
        mrNumber: 2,
        title: 'fix(billing): invoice rounding',
        totalFollowups: 1,
      }),
    ];

    const reviews = [
      ReviewStatsFactory.create({
        id: 'r1',
        mrNumber: 1,
        timestamp: daysAgoIso(3),
        blocking: 3,
        diffStats: { commitsCount: 4, additions: 500, deletions: 200 },
        categoryBreakdown: {
          security: 2,
          logic: 1,
          performance: 0,
          typeSafety: 0,
          style: 0,
          dependencies: 0,
        },
      }),
      ReviewStatsFactory.create({
        id: 'r2',
        mrNumber: 2,
        timestamp: daysAgoIso(20),
        blocking: 1,
        categoryBreakdown: {
          security: 1,
          logic: 0,
          performance: 0,
          typeSafety: 0,
          style: 0,
          dependencies: 0,
        },
      }),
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
      ReviewStatsFactory.create({
        id: 'r1',
        mrNumber: 10,
        timestamp: daysAgoIso(2),
        blocking: 1,
        diffStats: { commitsCount: 2, additions: 700, deletions: 0 },
      }),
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
