import type {
  DiffStats,
  TrackedMergeRequest,
} from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { DEFAULT_TARGET_GRADE, parseQualityGrade } from '@/frontend/shared/quality/qualityGrade.js';

/** The `/api/mr-tracking` list a merge request comes from (legacy `_sheetType`). */
export type SheetType = 'pending-fix' | 'pending-approval' | 'parked';

/** A tracked merge request with the `/api/mr-tracking` list it comes from (legacy `mrDataStore` entry). */
export type TrackedMergeRequestSheet = TrackedMergeRequest & { readonly sheetType: SheetType };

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
