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

type TrackedRecord = Readonly<Record<string, unknown>>;

function countOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function filledText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function requestedByOf(tracked: TrackedRecord | null): string | null {
  const assignment = tracked?.assignment;
  if (typeof assignment !== 'object' || assignment === null) return null;
  return (
    filledText(Reflect.get(assignment, 'displayName')) ??
    filledText(Reflect.get(assignment, 'username'))
  );
}

function nextStepOf(row: PullRequestRow, tracked: TrackedRecord | null): NextStep {
  if (row.lane === 'review' || row.lane === 'parked' || row.lane === 'dormant') return row.lane;
  if (row.lane === 'fix') return tracked?.autoFollowup === false ? 'fixManual' : 'fix';
  return Number(tracked?.totalWarnings) > 0 ? 'approveWarnings' : 'approve';
}

export function buildPullRequestDetail(
  row: PullRequestRow,
  tracked: TrackedRecord | null,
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
    reviews: countOf(tracked?.totalReviews),
    followups: countOf(tracked?.totalFollowups),
    blocking: countOf(tracked?.totalBlocking),
    warnings: countOf(tracked?.totalWarnings),
    openThreads: row.threads.open,
    totalThreads: row.threads.total,
    nextStep: nextStepOf(row, tracked),
    requestedBy: requestedByOf(tracked),
    branches: tracked
      ? { source: String(tracked.sourceBranch ?? ''), target: String(tracked.targetBranch ?? '') }
      : null,
    autoFollowup: tracked?.autoFollowup !== false,
    jobId: row.jobId,
  };
}
