import type { ReviewOutcome } from '@/frontend/shared/quality/reviewOutcome.js';
import type { ReviewSlaConfig } from '@/frontend/shared/reviewSla/reviewSla.js';
import { DEFAULT_REVIEW_SLA_CONFIG } from '@/frontend/shared/reviewSla/reviewSla.js';

export type MergeRequestAuthor = {
  readonly username: string;
  readonly displayName: string | null;
};

/** A merge request of `/api/mr-tracking` (pending fix, pending approval or parked). */
export type TrackedMergeRequest = {
  readonly id: string;
  readonly mrNumber: number;
  readonly project: string | null;
  readonly title: string;
  readonly url: string | null;
  readonly platform: string | null;
  readonly author: MergeRequestAuthor | null;
  readonly openThreads: number;
  readonly totalThreads: number;
  readonly totalWarnings: number;
  readonly createdAt: string | null;
  readonly lastPushAt: string | null;
  readonly lastReviewAt: string | null;
  readonly approvedAt: string | null;
  readonly parkedAt: string | null;
  readonly outcome: ReviewOutcome;
  /** The server record, unvalidated, handed to the PR detail lot through the shell. */
  readonly record: Readonly<Record<string, unknown>>;
};

/** A merged or closed merge request of the completed section. */
export type CompletedMergeRequest = {
  readonly mrNumber: number | null;
  readonly platform: string | null;
  readonly state: string | null;
  readonly url: string | null;
  readonly title: string;
};

export type MergeRequestTracking = {
  readonly pendingFix: readonly TrackedMergeRequest[];
  readonly pendingApproval: readonly TrackedMergeRequest[];
  readonly parked: readonly TrackedMergeRequest[];
  readonly merged: readonly CompletedMergeRequest[];
  readonly closed: readonly CompletedMergeRequest[];
  readonly dormantThresholdDays: number;
  readonly reviewSla: ReviewSlaConfig;
};

export const DEFAULT_DORMANT_THRESHOLD_DAYS = 30;

/** Legacy `fetchMrTracking` without a project: nothing tracked, default dormant threshold and SLA. */
export const EMPTY_TRACKING: MergeRequestTracking = {
  pendingFix: [],
  pendingApproval: [],
  parked: [],
  merged: [],
  closed: [],
  dormantThresholdDays: DEFAULT_DORMANT_THRESHOLD_DAYS,
  reviewSla: DEFAULT_REVIEW_SLA_CONFIG,
};

/** A review request waiting for a semi-auto confirmation (`/api/pending-reviews`). */
export type PendingReview = {
  readonly identifier: string;
  readonly projectPath: string;
  readonly mrNumber: number;
  readonly platform: string | null;
  readonly title: string;
  readonly url: string | null;
  readonly createdAt: string | null;
};

/** A merge request over the diff budget of its project (`/api/size-blocks`). */
export type SizeBlock = {
  readonly mrId: string;
  readonly mrNumber: number;
  readonly platform: string | null;
  readonly title: string;
  readonly url: string | null;
  readonly author: MergeRequestAuthor | null;
  readonly projectPath: string;
  readonly countedLines: number;
  readonly budget: number;
  readonly blockedAt: string | null;
};

export type AgentStepStatus = 'completed' | 'running' | 'failed' | 'pending';

export type AgentStep = {
  readonly label: string;
  readonly status: AgentStepStatus;
};

/** An active review job of the shell feed. */
export type QueueJob = {
  readonly id: string;
  readonly mrNumber: number;
  readonly project: string;
  readonly platform: string | null;
  readonly title: string;
  readonly url: string | null;
  readonly isQueued: boolean;
  readonly isRunning: boolean;
  readonly isFollowup: boolean;
  readonly startedAt: string | null;
  readonly author: MergeRequestAuthor | null;
  readonly steps: readonly AgentStep[];
};

/** A review report file of `/api/reviews`. */
export type ReviewFile = {
  readonly filename: string;
  readonly mrNumber: string;
  readonly title: string | null;
  readonly type: string;
  readonly sizeBytes: number;
  readonly date: string;
};

export function trackedMergeRequestsOf(
  tracking: MergeRequestTracking,
): readonly TrackedMergeRequest[] {
  return [...tracking.pendingFix, ...tracking.pendingApproval, ...tracking.parked];
}
