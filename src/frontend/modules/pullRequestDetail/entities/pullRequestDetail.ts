import type { TrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import type {
  PullRequestRow,
  QueueLane,
  RowAuthor,
} from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import type { ReviewVerdict } from '@/frontend/shared/quality/reviewOutcome.js';
import type { ReviewSlaStatus } from '@/frontend/shared/reviewSla/reviewSla.js';

export type NextStep =
  | 'review'
  | 'parked'
  | 'dormant'
  | 'fix'
  | 'fixManual'
  | 'approve'
  | 'approveWarnings';

/** Legacy `buildPrDetailModel`: the queue row plus what the tracked merge request adds. */
export type PullRequestDetail = {
  readonly id: string;
  readonly lane: QueueLane;
  readonly isTracked: boolean;
  readonly mrNumber: number;
  readonly prefix: string;
  readonly subject: string;
  readonly scope: string | null;
  readonly url: string;
  readonly author: RowAuthor | null;
  readonly idleDays: number;
  readonly sla: ReviewSlaStatus | null;
  readonly grade: QualityGrade | null;
  readonly verdict: ReviewVerdict | null;
  readonly reviews: number;
  readonly followups: number;
  readonly blocking: number;
  readonly warnings: number;
  readonly openThreads: number;
  readonly totalThreads: number;
  readonly nextStep: NextStep;
  readonly requestedBy: string | null;
  readonly branches: { readonly source: string; readonly target: string } | null;
  readonly autoFollowup: boolean;
  readonly jobId: string | null;
};

function nextStepOf(row: PullRequestRow, tracked: TrackedMergeRequest | null): NextStep {
  if (row.lane === 'review' || row.lane === 'parked' || row.lane === 'dormant') return row.lane;
  if (row.lane === 'fix') return tracked?.autoFollowup === false ? 'fixManual' : 'fix';
  return (tracked?.totalWarnings ?? 0) > 0 ? 'approveWarnings' : 'approve';
}

export function buildPullRequestDetail(
  row: PullRequestRow,
  tracked: TrackedMergeRequest | null,
): PullRequestDetail {
  return {
    id: row.id,
    lane: row.lane,
    isTracked: tracked !== null,
    mrNumber: row.mrNumber,
    prefix: row.prefix,
    subject: row.subject,
    scope: row.scope,
    url: row.url,
    author: row.author,
    idleDays: row.idleDays,
    sla: row.sla,
    grade: row.outcome.grade,
    verdict: row.outcome.verdict,
    reviews: tracked?.totalReviews ?? 0,
    followups: tracked?.totalFollowups ?? 0,
    blocking: tracked?.totalBlocking ?? 0,
    warnings: tracked?.totalWarnings ?? 0,
    openThreads: row.threads.open,
    totalThreads: row.threads.total,
    nextStep: nextStepOf(row, tracked),
    requestedBy: tracked?.assignee ?? null,
    branches: tracked ? { source: tracked.sourceBranch, target: tracked.targetBranch } : null,
    autoFollowup: tracked?.autoFollowup ?? true,
    jobId: row.jobId,
  };
}
