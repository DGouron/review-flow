import type {
  MergeRequestAuthor,
  MergeRequestTracking,
  PendingReview,
  QueueJob,
  SizeBlock,
  TrackedMergeRequest,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { parseConventionalTitle } from '@/frontend/shared/pullRequest/conventionalTitle.js';
import type {
  PullRequestPlatform,
  PullRequestRow,
  QueueLane,
  RowAuthor,
  RowReason,
  RowThreads,
} from '@/frontend/shared/pullRequest/pullRequestRow.js';
import { NO_REVIEW_OUTCOME } from '@/frontend/shared/quality/reviewOutcome.js';
import type { ReviewSlaConfig, ReviewSlaStatus } from '@/frontend/shared/reviewSla/reviewSla.js';
import { evaluateReviewSla } from '@/frontend/shared/reviewSla/reviewSla.js';

export const ACTIVE_SLA_LANES: ReadonlySet<QueueLane> = new Set([
  'approve',
  'fix',
  'pending',
  'oversized',
  'review',
]);

/** Everything the queue reads to place the pull requests in their lanes. */
export type QueueRowSources = {
  readonly tracking: MergeRequestTracking;
  readonly pendingReviews: readonly PendingReview[];
  readonly sizeBlocks: readonly SizeBlock[];
  readonly activeJobs: readonly QueueJob[];
  readonly projectPath: string | null;
  readonly projectAliases: readonly string[];
  readonly nowMilliseconds: number;
};

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const NO_THREADS: RowThreads = { open: 0, total: 0 };

type TrackedSource = { readonly mergeRequest: TrackedMergeRequest; readonly sourceLane: QueueLane };

type RowContext = {
  readonly nowMilliseconds: number;
  readonly dormantThresholdDays: number;
  readonly reviewSla: ReviewSlaConfig;
};

export function lastActivityOf(mergeRequest: TrackedMergeRequest): string | null {
  const timestamps = [
    mergeRequest.createdAt,
    mergeRequest.lastPushAt,
    mergeRequest.lastReviewAt,
    mergeRequest.approvedAt,
  ]
    .filter((value): value is string => value !== null && !Number.isNaN(Date.parse(value)))
    .toSorted((left, right) => Date.parse(right) - Date.parse(left));
  return timestamps[0] ?? null;
}

function initialsOf(label: string): string {
  const words = label.split(/[\s._-]+/).filter(Boolean);
  if (words.length >= 2) return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
  return label.slice(0, 2).toUpperCase();
}

function rowAuthorOf(author: MergeRequestAuthor | null): RowAuthor | null {
  if (!author?.username) return null;
  const label = author.displayName || author.username;
  return { username: author.username, label, initials: initialsOf(label) };
}

function idleDaysOf(timestamp: string | null, nowMilliseconds: number): number {
  if (timestamp === null) return 0;
  return Math.max(0, Math.floor((nowMilliseconds - Date.parse(timestamp)) / DAY_MILLISECONDS));
}

function threadsOf(mergeRequest: TrackedMergeRequest): RowThreads {
  return { open: mergeRequest.openThreads, total: mergeRequest.totalThreads };
}

function trackedReason(
  mergeRequest: TrackedMergeRequest,
  lane: QueueLane,
  sourceLane: QueueLane,
): RowReason {
  if (lane === 'parked') return { kind: 'parked' };
  if (lane === 'dormant') return { kind: sourceLane === 'fix' ? 'dormantChanges' : 'dormantReady' };
  if (lane === 'fix' && mergeRequest.openThreads > 0) {
    return { kind: 'openThreads', count: mergeRequest.openThreads };
  }
  if (lane === 'fix') return { kind: 'changesRequested' };
  if (mergeRequest.totalWarnings > 0) {
    return { kind: 'warningsLeft', count: mergeRequest.totalWarnings };
  }
  return { kind: mergeRequest.totalThreads > 0 ? 'allResolved' : 'noFinding' };
}

function jobReason(job: QueueJob): RowReason {
  if (job.isQueued) return { kind: 'queued' };
  return { kind: job.isFollowup ? 'followupRunning' : 'reviewRunning' };
}

type RowIdentity = Pick<
  PullRequestRow,
  'mrNumber' | 'platform' | 'prefix' | 'rawTitle' | 'subject' | 'scope' | 'breaking' | 'url'
>;

function platformOf(platform: string | null, id: string): PullRequestPlatform {
  return platform === 'gitlab' || id.startsWith('gitlab') ? 'gitlab' : 'github';
}

function identityOf(
  mrNumber: number,
  platform: PullRequestPlatform,
  title: string,
  url: string | null,
): RowIdentity {
  const parsedTitle = parseConventionalTitle(title);
  return {
    mrNumber,
    platform,
    prefix: platform === 'gitlab' ? '!' : '#',
    rawTitle: title,
    subject: parsedTitle.subject,
    scope: parsedTitle.scope,
    breaking: parsedTitle.breaking,
    url: url ?? '',
  };
}

function slaOf(lastActivity: string | null, context: RowContext): ReviewSlaStatus {
  return evaluateReviewSla(lastActivity, context.nowMilliseconds, context.reviewSla);
}

function trackedRow(
  mergeRequest: TrackedMergeRequest,
  sourceLane: QueueLane,
  context: RowContext,
): PullRequestRow {
  const lastActivity = lastActivityOf(mergeRequest);
  const idleDays = idleDaysOf(lastActivity, context.nowMilliseconds);
  const isParked = sourceLane === 'parked' || mergeRequest.parkedAt !== null;
  const lane = isParked
    ? 'parked'
    : idleDays > context.dormantThresholdDays
      ? 'dormant'
      : sourceLane;
  return {
    ...identityOf(
      mergeRequest.mrNumber,
      platformOf(mergeRequest.platform, mergeRequest.id),
      mergeRequest.title,
      mergeRequest.url,
    ),
    id: mergeRequest.id,
    lane,
    sourceLane,
    author: rowAuthorOf(mergeRequest.author),
    reason: trackedReason(mergeRequest, lane, sourceLane),
    threads: threadsOf(mergeRequest),
    lastActivity,
    idleDays,
    sla: ACTIVE_SLA_LANES.has(lane) ? slaOf(lastActivity, context) : null,
    parkedAt: isParked ? mergeRequest.parkedAt : null,
    outcome: mergeRequest.outcome,
    jobId: null,
    jobStatus: null,
    pendingId: null,
  };
}

function jobRow(job: QueueJob, tracked: TrackedSource | null, context: RowContext): PullRequestRow {
  const base = tracked ? trackedRow(tracked.mergeRequest, tracked.sourceLane, context) : null;
  const lastActivity = base ? base.lastActivity : job.startedAt;
  return {
    ...identityOf(
      job.mrNumber,
      platformOf(job.platform, job.id),
      tracked ? tracked.mergeRequest.title : job.title,
      job.url,
    ),
    id: base ? base.id : job.id,
    lane: 'review',
    sourceLane: base ? base.sourceLane : 'review',
    author: base ? base.author : job.id.startsWith('github') ? rowAuthorOf(job.author) : null,
    reason: jobReason(job),
    threads: base ? base.threads : NO_THREADS,
    lastActivity,
    idleDays: 0,
    sla: slaOf(lastActivity, context),
    parkedAt: null,
    outcome: base ? base.outcome : NO_REVIEW_OUTCOME,
    jobId: job.id,
    jobStatus: job.isQueued ? 'queued' : 'running',
    pendingId: null,
  };
}

function pendingRow(
  pending: PendingReview,
  tracked: TrackedSource | null,
  context: RowContext,
): PullRequestRow {
  const lastActivity = pending.createdAt;
  return {
    ...identityOf(
      pending.mrNumber,
      platformOf(pending.platform, `pending:${pending.identifier}`),
      pending.title,
      pending.url,
    ),
    id: `pending:${pending.identifier}`,
    lane: 'pending',
    sourceLane: 'pending',
    author: tracked ? rowAuthorOf(tracked.mergeRequest.author) : null,
    reason: { kind: 'awaitingConfirmation' },
    threads: tracked ? threadsOf(tracked.mergeRequest) : NO_THREADS,
    lastActivity,
    idleDays: idleDaysOf(lastActivity, context.nowMilliseconds),
    sla: slaOf(lastActivity, context),
    parkedAt: null,
    outcome: tracked ? tracked.mergeRequest.outcome : NO_REVIEW_OUTCOME,
    jobId: null,
    jobStatus: null,
    pendingId: pending.identifier,
  };
}

function oversizedRow(
  block: SizeBlock,
  tracked: TrackedSource | null,
  context: RowContext,
): PullRequestRow {
  const lastActivity = block.blockedAt;
  return {
    ...identityOf(block.mrNumber, platformOf(block.platform, block.mrId), block.title, block.url),
    id: block.mrId,
    lane: 'oversized',
    sourceLane: 'oversized',
    author:
      rowAuthorOf(block.author) ?? (tracked ? rowAuthorOf(tracked.mergeRequest.author) : null),
    reason: { kind: 'sizeBlocked', lines: block.countedLines, budget: block.budget },
    threads: tracked ? threadsOf(tracked.mergeRequest) : NO_THREADS,
    lastActivity,
    idleDays: idleDaysOf(lastActivity, context.nowMilliseconds),
    sla: slaOf(lastActivity, context),
    parkedAt: null,
    outcome: tracked ? tracked.mergeRequest.outcome : NO_REVIEW_OUTCOME,
    jobId: null,
    jobStatus: null,
    pendingId: null,
  };
}

function trackedSourcesOf(tracking: MergeRequestTracking): readonly TrackedSource[] {
  const laneOf = (mergeRequest: TrackedMergeRequest, lane: QueueLane): TrackedSource => ({
    mergeRequest,
    sourceLane: mergeRequest.parkedAt !== null ? 'parked' : lane,
  });
  return [
    ...tracking.pendingApproval.map((mergeRequest) => laneOf(mergeRequest, 'approve')),
    ...tracking.pendingFix.map((mergeRequest) => laneOf(mergeRequest, 'fix')),
    ...tracking.parked.map(
      (mergeRequest): TrackedSource => ({ mergeRequest, sourceLane: 'parked' }),
    ),
  ];
}

const keyOf = (project: string | null, mrNumber: number): string => `${project}#${mrNumber}`;

/** Places every tracked merge request, pending review, size block and job of the project in its lane. */
export function collectQueueRows(sources: QueueRowSources): readonly PullRequestRow[] {
  const context: RowContext = {
    nowMilliseconds: sources.nowMilliseconds,
    dormantThresholdDays: sources.tracking.dormantThresholdDays,
    reviewSla: sources.tracking.reviewSla,
  };
  const tracked = trackedSourcesOf(sources.tracking);
  const aliases = new Set(sources.projectAliases);
  const jobs = sources.activeJobs.filter((job) => aliases.has(job.project));
  const pendingReviews = sources.pendingReviews.filter((pending) =>
    aliases.has(pending.projectPath),
  );
  const sizeBlocks = sources.sizeBlocks.filter(
    (block) => block.projectPath === sources.projectPath,
  );
  const handledElsewhere = new Set([
    ...jobs.map((job) => keyOf(job.project, job.mrNumber)),
    ...pendingReviews.map((pending) => keyOf(pending.projectPath, pending.mrNumber)),
  ]);
  const blockedIds = new Set(sizeBlocks.map((block) => block.mrId));
  const trackedAt = (project: string, mrNumber: number): TrackedSource | null =>
    tracked.find(
      (source) =>
        keyOf(source.mergeRequest.project, source.mergeRequest.mrNumber) ===
        keyOf(project, mrNumber),
    ) ?? null;
  const trackedById = (id: string): TrackedSource | null =>
    tracked.find((source) => source.mergeRequest.id === id) ?? null;
  return [
    ...tracked
      .filter(
        ({ mergeRequest }) =>
          !handledElsewhere.has(keyOf(mergeRequest.project, mergeRequest.mrNumber)) &&
          !blockedIds.has(mergeRequest.id),
      )
      .map(({ mergeRequest, sourceLane }) => trackedRow(mergeRequest, sourceLane, context)),
    ...pendingReviews.map((pending) =>
      pendingRow(pending, trackedAt(pending.projectPath, pending.mrNumber), context),
    ),
    ...sizeBlocks.map((block) => oversizedRow(block, trackedById(block.mrId), context)),
    ...jobs.map((job) => jobRow(job, trackedAt(job.project, job.mrNumber), context)),
  ];
}
