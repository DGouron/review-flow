import { EMPTY_TRACKING } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import {
  savedSlaPolicyOf,
  slaPolicyOf,
  withSlaPolicy,
} from '@/frontend/modules/reviewQueue/entities/slaPolicy.js';
import { TrackedMergeRequestBuilder } from '@/tests/builders/frontend/trackedMergeRequest.builder.js';

describe('queue SLA policy', () => {
  it('reads a drafted policy', () => {
    expect(slaPolicyOf({ targetHours: 48, warningPercent: 60, dormantThresholdDays: 14 })).toEqual({
      dormantThresholdDays: 14,
      reviewSla: { targetHours: 48, warningPercent: 60 },
    });
  });

  it('falls back to 30 days, 24 h and 75 % for missing or invalid values', () => {
    expect(
      slaPolicyOf({ targetHours: 500, warningPercent: Number.NaN, dormantThresholdDays: 0 }),
    ).toEqual({ dormantThresholdDays: 30, reviewSla: { targetHours: 24, warningPercent: 75 } });
  });

  it('reads the saved project config, defaults included', () => {
    expect(
      savedSlaPolicyOf({
        reviewSlaHours: 12,
        reviewSlaWarningPercent: 80,
        dormantThresholdDays: 45,
      }),
    ).toEqual({ dormantThresholdDays: 45, reviewSla: { targetHours: 12, warningPercent: 80 } });
    expect(savedSlaPolicyOf({ reviewSlaHours: null, dormantThresholdDays: '45' })).toEqual({
      dormantThresholdDays: 30,
      reviewSla: { targetHours: 24, warningPercent: 75 },
    });
  });

  it('applies a policy to the tracked merge requests, keeping them', () => {
    const tracked = new TrackedMergeRequestBuilder().build();
    const tracking = { ...EMPTY_TRACKING, pendingFix: [tracked] };

    const applied = withSlaPolicy(tracking, {
      dormantThresholdDays: 14,
      reviewSla: { targetHours: 48, warningPercent: 60 },
    });

    expect(applied).toEqual({
      ...tracking,
      dormantThresholdDays: 14,
      reviewSla: { targetHours: 48, warningPercent: 60 },
    });
  });
});
