import type { ReviewOutcome } from '@/frontend/shared/quality/reviewOutcome.js';

export type DiffStats = {
  readonly commitsCount: number;
  readonly additions: number;
  readonly deletions: number;
};

/** One recorded review or follow-up of the merge request. */
export type SheetReviewEvent = {
  readonly type: 'review' | 'followup';
  readonly timestamp: string | null;
  readonly blocking: number;
  readonly outcome: ReviewOutcome;
  readonly diffStats: DiffStats | null;
};

/**
 * A merge request of `/api/mr-tracking` as the PR detail panel and the merge request sheet read
 * it, whether it comes from the queue selection or from the sheet's own request.
 */
export type TrackedMergeRequest = {
  readonly id: string;
  readonly mrNumber: number | null;
  readonly platform: string | null;
  readonly title: string;
  readonly url: string | null;
  readonly project: string | null;
  /** Who asked for the review: display name, else username. */
  readonly assignee: string | null;
  readonly sourceBranch: string;
  readonly targetBranch: string;
  readonly totalReviews: number;
  readonly totalFollowups: number;
  readonly totalBlocking: number;
  readonly totalWarnings: number;
  readonly openThreads: number;
  /** Only an explicit `false` turns the automatic follow-up off. */
  readonly autoFollowup: boolean;
  readonly totalDurationMilliseconds: number | null;
  readonly createdAt: string | null;
  readonly lastReviewAt: string | null;
  readonly latestOutcome: ReviewOutcome;
  readonly reviews: readonly SheetReviewEvent[];
};
