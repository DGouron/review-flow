import { describe, expect, it } from 'vitest';

import { GetProjectSlaSummaryUseCase } from '@/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function hoursAgo(hours: number): string {
  return new Date(NOW - hours * HOUR_MS).toISOString();
}

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY_MS).toISOString();
}

describe('GetProjectSlaSummaryUseCase', () => {
  it('computes active and breach counts for a single project while excluding dormant and parked MRs', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      '/repo/A',
      new TrackedMrBuilder()
        .withId('mr-1')
        .withState('pending-approval')
        .withCreatedAt(hoursAgo(40))
        .withLastReviewAt(hoursAgo(30))
        .build(),
    );
    gateway.create(
      '/repo/A',
      new TrackedMrBuilder()
        .withId('mr-2')
        .withState('pending-fix')
        .withCreatedAt(hoursAgo(12))
        .withLastReviewAt(hoursAgo(10))
        .build(),
    );
    gateway.create(
      '/repo/A',
      new TrackedMrBuilder()
        .withId('mr-dormant')
        .withState('pending-approval')
        .withCreatedAt(daysAgo(60))
        .withLastReviewAt(daysAgo(45))
        .build(),
    );
    gateway.create(
      '/repo/A',
      new TrackedMrBuilder()
        .withId('mr-parked')
        .withState('pending-approval')
        .withCreatedAt(hoursAgo(50))
        .withLastReviewAt(hoursAgo(36))
        .withParkedAt(hoursAgo(1))
        .build(),
    );

    const usecase = new GetProjectSlaSummaryUseCase({
      reviewRequestTrackingGateway: gateway,
      getReviewSla: () => ({ targetHours: 24, warningPercent: 75 }),
      getDormantThresholdDays: () => 30,
      now: () => new Date(NOW),
    });

    expect(usecase.execute({ projectPath: '/repo/A' })).toEqual({
      activeCount: 2,
      breachCount: 1,
      targetHours: 24,
      warningPercent: 75,
    });
  });

  it('keeps projects strictly isolated using each project own SLA and dormant threshold', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      '/repo/A',
      new TrackedMrBuilder()
        .withId('mr-a')
        .withState('pending-approval')
        .withCreatedAt(hoursAgo(36))
        .withLastReviewAt(hoursAgo(30))
        .build(),
    );
    gateway.create(
      '/repo/B',
      new TrackedMrBuilder()
        .withId('mr-b')
        .withState('pending-approval')
        .withCreatedAt(hoursAgo(36))
        .withLastReviewAt(hoursAgo(30))
        .build(),
    );

    const usecase = new GetProjectSlaSummaryUseCase({
      reviewRequestTrackingGateway: gateway,
      getReviewSla: (projectPath) =>
        projectPath === '/repo/A'
          ? { targetHours: 24, warningPercent: 75 }
          : { targetHours: 48, warningPercent: 75 },
      getDormantThresholdDays: () => 30,
      now: () => new Date(NOW),
    });

    expect(usecase.execute({ projectPath: '/repo/A' })).toEqual({
      activeCount: 1,
      breachCount: 1,
      targetHours: 24,
      warningPercent: 75,
    });
    expect(usecase.execute({ projectPath: '/repo/B' })).toEqual({
      activeCount: 1,
      breachCount: 0,
      targetHours: 48,
      warningPercent: 75,
    });
  });

  it('returns zero counts when project has no tracked MRs', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const usecase = new GetProjectSlaSummaryUseCase({
      reviewRequestTrackingGateway: gateway,
      getReviewSla: () => ({ targetHours: 24, warningPercent: 75 }),
      getDormantThresholdDays: () => 30,
      now: () => new Date(NOW),
    });

    expect(usecase.execute({ projectPath: '/repo/empty' })).toEqual({
      activeCount: 0,
      breachCount: 0,
      targetHours: 24,
      warningPercent: 75,
    });
  });
});
