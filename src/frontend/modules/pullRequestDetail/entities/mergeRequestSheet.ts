import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { DEFAULT_TARGET_GRADE, parseQualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import type { ReviewOutcome } from '@/frontend/shared/quality/reviewOutcome.js';

/** The `/api/mr-tracking` list a merge request comes from (legacy `_sheetType`). */
export type SheetType = 'pending-fix' | 'pending-approval' | 'parked';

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

/** A tracked merge request as the sheet reads it (legacy `mrDataStore` entry). */
export type TrackedMergeRequestSheet = {
  readonly id: string;
  readonly sheetType: SheetType;
  readonly mrNumber: number | null;
  readonly platform: string | null;
  readonly title: string;
  readonly url: string | null;
  readonly project: string | null;
  readonly assignee: string | null;
  readonly openThreads: number;
  readonly totalDurationMilliseconds: number | null;
  readonly totalBlocking: number;
  readonly totalWarnings: number;
  readonly sourceBranch: string;
  readonly targetBranch: string;
  readonly createdAt: string | null;
  readonly lastReviewAt: string | null;
  readonly latestOutcome: ReviewOutcome;
  readonly reviews: readonly SheetReviewEvent[];
};

/**
 * Legacy `mrDataStore` was filled from the pending fix, then pending approval, then parked lists:
 * an id listed twice reads as its last entry.
 */
export function findTrackedMergeRequest(
  trackedMergeRequests: readonly TrackedMergeRequestSheet[],
  mrId: string,
): TrackedMergeRequestSheet | null {
  return trackedMergeRequests.findLast((mergeRequest) => mergeRequest.id === mrId) ?? null;
}

/** Legacy `drawIssuesBreakdown(..., resolved)`: one resolved slice when no thread is left open. */
export function resolvedThreadsOf(sheet: TrackedMergeRequestSheet): number {
  return sheet.openThreads === 0 ? 1 : 0;
}

/** The diff of the latest review that recorded one. */
export function latestDiffStatsOf(sheet: TrackedMergeRequestSheet): DiffStats | null {
  return sheet.reviews.findLast((review) => review.diffStats !== null)?.diffStats ?? null;
}

/** Legacy `activeTargetGrade`: the project quality threshold, `B` when it sets none (or an unknown one). */
export function targetGradeOf(qualityThreshold: string | null): QualityGrade {
  return parseQualityGrade(qualityThreshold) ?? DEFAULT_TARGET_GRADE;
}
