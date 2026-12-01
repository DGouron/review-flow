import { describe, expect, it } from 'vitest';

import {
  buildContributorProfiles,
  computeKnowledgeSilos,
  computeReviewLoad,
} from '@/modules/statistics-insights/entities/teamIntelligence/knowledgeSilos.js';
import { ReviewStatsFactory } from '@/tests/factories/projectStats.factory.js';
import { TrackedMrFactory } from '@/tests/factories/trackedMr.factory.js';

const NOW = new Date('2026-11-30T12:00:00Z');
const DAY_MS = 86_400_000;

function daysAgoIso(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

describe('knowledgeSilos & reviewLoad', () => {
  it('flags overloaded reviewer at 19 reviews when team median is 6', () => {
    const reviews = [
      ...Array.from({ length: 19 }, (_, index) =>
        ReviewStatsFactory.create({
          id: `c-${index}`,
          mrNumber: index + 1,
          timestamp: daysAgoIso(2),
          assignedBy: 'claire',
        }),
      ),
      ...Array.from({ length: 6 }, (_, index) =>
        ReviewStatsFactory.create({
          id: `h-${index}`,
          mrNumber: 100 + index,
          timestamp: daysAgoIso(2),
          assignedBy: 'hugo',
        }),
      ),
      ...Array.from({ length: 6 }, (_, index) =>
        ReviewStatsFactory.create({
          id: `l-${index}`,
          mrNumber: 200 + index,
          timestamp: daysAgoIso(2),
          assignedBy: 'lea',
        }),
      ),
    ];

    const load = computeReviewLoad({ reviews, mrs: [], now: NOW });
    expect(load.teamMedian).toBe(6);
    expect(load.reviewers[0]).toMatchObject({
      username: 'claire',
      reviewsLast7Days: 19,
      isOverloaded: true,
    });
    expect(load.reviewers[1]?.isOverloaded).toBe(false);
  });

  it('detects bus-factor-1 silo with >= 5 reviews and reflects co-reviewer pairing', () => {
    const mrs = Array.from({ length: 10 }, (_, index) =>
      TrackedMrFactory.create({
        mrNumber: 10 + index,
        title: `feat(checkout): item ${index}`,
        author: { username: 'alice', displayName: null },
        assignment: { username: index < 9 ? 'claire' : 'hugo', assignedAt: daysAgoIso(4) },
        createdAt: daysAgoIso(4),
      }),
    );
    const reviews = mrs.map((mr, index) =>
      ReviewStatsFactory.create({
        id: `s-${index}`,
        mrNumber: mr.mrNumber,
        timestamp: daysAgoIso(3),
        assignedBy: mr.assignment.username,
      }),
    );

    const reviewLoad = computeReviewLoad({ reviews, mrs, now: NOW });
    const silos = computeKnowledgeSilos({
      reviews,
      mrs,
      pairings: { checkout: 'hugo' },
      reviewLoad,
      now: NOW,
    });

    expect(silos).toHaveLength(1);
    expect(silos[0]).toMatchObject({
      scope: 'checkout',
      busFactor: 1,
      primaryReviewer: 'claire',
      primarySharePercent: 90,
      suggestedCoReviewer: 'hugo',
      pairedCoReviewer: 'hugo',
      hasActivePairing: true,
    });

    const contributors = buildContributorProfiles({ reviews, mrs, reviewLoad, silos, now: NOW });
    expect(contributors.map((entry) => entry.username)).toEqual(['alice', 'claire', 'hugo']);
  });
});
