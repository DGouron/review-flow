import { describe, expect, it } from 'vitest';

import { computeCycleTimeBreakdown } from '@/modules/statistics-insights/entities/teamIntelligence/cycleTimeBreakdown.js';
import { ReviewEventBuilder } from '@/tests/builders/reviewEvent.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

const NOW = new Date('2026-11-30T12:00:00Z');
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function completedMr(
  index: number,
  waitHours: number,
  fixHours: number,
  approvalHours: number,
  daysAgo = index + 1,
) {
  const completedMs = NOW.getTime() - daysAgo * DAY_MS;
  const lastReviewMs = completedMs - approvalHours * HOUR_MS;
  const firstReviewMs = lastReviewMs - fixHours * HOUR_MS;
  const createdMs = firstReviewMs - waitHours * HOUR_MS;

  return new TrackedMrBuilder()
    .withId(`mr-${index}`)
    .withMrNumber(100 + index)
    .withState('merged')
    .withCreatedAt(new Date(createdMs).toISOString())
    .withLastReviewAt(new Date(lastReviewMs).toISOString())
    .withApprovedAt(new Date(completedMs).toISOString())
    .withMergedAt(new Date(completedMs).toISOString())
    .withReviews([
      new ReviewEventBuilder().withTimestamp(new Date(firstReviewMs).toISOString()).build(),
    ])
    .build();
}

describe('computeCycleTimeBreakdown', () => {
  it('returns hasEnoughData false when fewer than 3 completed PRs exist in last 30 days', () => {
    const result = computeCycleTimeBreakdown({
      mrs: [completedMr(1, 10, 5, 5), completedMr(2, 10, 5, 5), completedMr(3, 10, 5, 5, 45)],
      slaTargetHours: 24,
      now: NOW,
    });

    expect(result.hasEnoughData).toBe(false);
    expect(result.completedCount).toBe(2);
    expect(result.primaryBottleneck).toBeNull();
    expect(result.phases).toEqual([]);
  });

  it('splits 18h wait, 14h fix, 9h approval into 44% firstReviewWait primary bottleneck', () => {
    const result = computeCycleTimeBreakdown({
      mrs: [completedMr(1, 18, 14, 9), completedMr(2, 18, 14, 9), completedMr(3, 18, 14, 9)],
      slaTargetHours: 24,
      now: NOW,
    });

    expect(result.hasEnoughData).toBe(true);
    expect(result.totalAverageHours).toBe(41);
    expect(result.exceedsSla).toBe(true);
    expect(result.primaryBottleneck).toBe('firstReviewWait');
    expect(result.phases).toEqual([
      { key: 'firstReviewWait', averageHours: 18, sharePercent: 44, isPrimaryBottleneck: true },
      { key: 'fixRounds', averageHours: 14, sharePercent: 34, isPrimaryBottleneck: false },
      { key: 'finalApprovalWait', averageHours: 9, sharePercent: 22, isPrimaryBottleneck: false },
    ]);
  });

  it('marks exceedsSla false when total average stays within SLA target', () => {
    const result = computeCycleTimeBreakdown({
      mrs: [completedMr(1, 4, 8, 2), completedMr(2, 4, 8, 2), completedMr(3, 4, 8, 2)],
      slaTargetHours: 24,
      now: NOW,
    });

    expect(result.exceedsSla).toBe(false);
    expect(result.primaryBottleneck).toBe('fixRounds');
  });
});
