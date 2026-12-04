import type { PriorityItems, SessionActionType } from '@/frontend/shared/shell/activityPorts.js';

export type ActionBreakdown = Readonly<Record<SessionActionType, number>>;

export type SessionMetrics = {
  readonly sessionStartedAt: number;
  readonly firstUsefulActionDelay: number | null;
  readonly actionCount: number;
  readonly actionBreakdown: ActionBreakdown;
  readonly currentPriorityItemId: string | null;
  readonly currentPriorityItemStartedAt: number | null;
  readonly resolvedPriorityDurations: readonly number[];
};

export type SessionMetricsSnapshot = {
  readonly firstUsefulActionDelay: number | null;
  readonly actionCount: number;
  readonly actionBreakdown: ActionBreakdown;
  readonly averagePriorityResolution: number | null;
};

const NO_ACTION: ActionBreakdown = {
  followup: 0,
  open: 0,
  approve: 0,
  cancelReview: 0,
  syncThreads: 0,
  park: 0,
  other: 0,
};

export function startSessionMetrics(now: number): SessionMetrics {
  return {
    sessionStartedAt: now,
    firstUsefulActionDelay: null,
    actionCount: 0,
    actionBreakdown: NO_ACTION,
    currentPriorityItemId: null,
    currentPriorityItemStartedAt: null,
    resolvedPriorityDurations: [],
  };
}

/** Legacy `trackSessionAction`: the first useful action fixes the delay since the session start. */
export function trackSessionAction(
  metrics: SessionMetrics,
  actionType: SessionActionType,
  now: number,
): SessionMetrics {
  return {
    ...metrics,
    firstUsefulActionDelay:
      metrics.firstUsefulActionDelay ?? Math.max(0, now - metrics.sessionStartedAt),
    actionCount: metrics.actionCount + 1,
    actionBreakdown: {
      ...metrics.actionBreakdown,
      [actionType]: metrics.actionBreakdown[actionType] + 1,
    },
  };
}

/** Legacy `updatePriorityItemTracking`: times how long the top "fix now" item stays on top. */
export function trackPriorityItems(
  metrics: SessionMetrics,
  items: PriorityItems,
  now: number,
): SessionMetrics {
  const trackedId = metrics.currentPriorityItemId;
  const trackedSince = metrics.currentPriorityItemStartedAt;
  const resolved =
    trackedId !== null && trackedSince !== null && !items.pendingFixIds.includes(trackedId);
  const afterResolution: SessionMetrics =
    resolved && trackedSince !== null
      ? {
          ...metrics,
          resolvedPriorityDurations: [
            ...metrics.resolvedPriorityDurations,
            Math.max(0, now - trackedSince),
          ],
          currentPriorityItemId: null,
          currentPriorityItemStartedAt: null,
        }
      : metrics;
  if (items.nowLaneItemId === null) {
    return { ...afterResolution, currentPriorityItemId: null, currentPriorityItemStartedAt: null };
  }
  if (afterResolution.currentPriorityItemId !== items.nowLaneItemId) {
    return {
      ...afterResolution,
      currentPriorityItemId: items.nowLaneItemId,
      currentPriorityItemStartedAt: now,
    };
  }
  return afterResolution;
}

export function snapshotSessionMetrics(metrics: SessionMetrics): SessionMetricsSnapshot {
  const durations = metrics.resolvedPriorityDurations;
  return {
    firstUsefulActionDelay: metrics.firstUsefulActionDelay,
    actionCount: metrics.actionCount,
    actionBreakdown: metrics.actionBreakdown,
    averagePriorityResolution:
      durations.length === 0
        ? null
        : durations.reduce((total, duration) => total + duration, 0) / durations.length,
  };
}
