import { describe, expect, it } from 'vitest';

import { GetProjectSlaSummaryUseCase } from '@/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.js';
import { TrackedMrFactory } from '@/tests/factories/trackedMr.factory.js';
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
      TrackedMrFactory.create({
        id: 'mr-1',
        state: 'pending-approval',
        createdAt: hoursAgo(40),
        lastReviewAt: hoursAgo(30),
      }),
    );
    gateway.create(
      '/repo/A',
      TrackedMrFactory.create({
        id: 'mr-2',
        state: 'pending-fix',
        createdAt: hoursAgo(12),
        lastReviewAt: hoursAgo(10),
      }),
    );
    gateway.create(
      '/repo/A',
      TrackedMrFactory.create({
        id: 'mr-dormant',
        state: 'pending-approval',
        createdAt: daysAgo(60),
        lastReviewAt: daysAgo(45),
      }),
    );
    gateway.create(
      '/repo/A',
      TrackedMrFactory.create({
        id: 'mr-parked',
        state: 'pending-approval',
        createdAt: hoursAgo(50),
        lastReviewAt: hoursAgo(36),
        parkedAt: hoursAgo(1),
      }),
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
      TrackedMrFactory.create({
        id: 'mr-a',
        state: 'pending-approval',
        createdAt: hoursAgo(36),
        lastReviewAt: hoursAgo(30),
      }),
    );
    gateway.create(
      '/repo/B',
      TrackedMrFactory.create({
        id: 'mr-b',
        state: 'pending-approval',
        createdAt: hoursAgo(36),
        lastReviewAt: hoursAgo(30),
      }),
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
