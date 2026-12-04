import type { MergeRequestTracking } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { DEFAULT_DORMANT_THRESHOLD_DAYS } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { ReviewSlaConfig } from '@/frontend/shared/reviewSla/reviewSla.js';
import { normalizeReviewSlaConfig } from '@/frontend/shared/reviewSla/reviewSla.js';

/** The project rules that put a merge request past SLA or in the dormant lane. */
export type QueueSlaPolicy = {
  readonly dormantThresholdDays: number;
  readonly reviewSla: ReviewSlaConfig;
};

export type SlaPolicyInput = {
  readonly targetHours: unknown;
  readonly warningPercent: unknown;
  readonly dormantThresholdDays: unknown;
};

/** Legacy `resolveDormantThresholdDays`: a positive finite number, else 30 days. */
function dormantThresholdOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : DEFAULT_DORMANT_THRESHOLD_DAYS;
}

/** Missing or out-of-range values fall back to 30 days, 24 h and 75 % (legacy `buildReviewQueueModel`). */
export function slaPolicyOf(input: SlaPolicyInput): QueueSlaPolicy {
  return {
    dormantThresholdDays: dormantThresholdOf(input.dormantThresholdDays),
    reviewSla: normalizeReviewSlaConfig({
      targetHours: input.targetHours,
      warningPercent: input.warningPercent,
    }),
  };
}

/** The policy of the project config answered by a settings save (legacy save flow). */
export function savedSlaPolicyOf(rawConfig: Readonly<Record<string, unknown>>): QueueSlaPolicy {
  return slaPolicyOf({
    targetHours: rawConfig.reviewSlaHours,
    warningPercent: rawConfig.reviewSlaWarningPercent,
    dormantThresholdDays: rawConfig.dormantThresholdDays,
  });
}

export function withSlaPolicy(
  tracking: MergeRequestTracking,
  policy: QueueSlaPolicy,
): MergeRequestTracking {
  return {
    ...tracking,
    dormantThresholdDays: policy.dormantThresholdDays,
    reviewSla: policy.reviewSla,
  };
}
