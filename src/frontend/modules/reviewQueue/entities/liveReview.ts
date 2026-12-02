import type {
  AgentStepStatus,
  QueueJob,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { parseConventionalTitle } from '@/frontend/shared/pullRequest/conventionalTitle.js';

export type LiveStepState = 'done' | 'now' | 'failed' | 'pending';

export type LiveReview = {
  readonly jobId: string;
  readonly jobType: 'review' | 'followup';
  readonly kind: 'queued' | 'review' | 'followup';
  readonly mrNumber: number;
  readonly prefix: '!' | '#';
  readonly subject: string;
  readonly project: string;
  readonly url: string;
  readonly isRunning: boolean;
  readonly steps: readonly { readonly label: string; readonly state: LiveStepState }[];
  /** `null` when the job carries no start date. */
  readonly elapsedMilliseconds: number | null;
};

const STEP_STATE: Readonly<Record<AgentStepStatus, LiveStepState>> = {
  completed: 'done',
  running: 'now',
  failed: 'failed',
  pending: 'pending',
};

function liveReviewOf(job: QueueJob, nowMilliseconds: number): LiveReview {
  const startedAt = job.startedAt === null ? Number.NaN : Date.parse(job.startedAt);
  const jobType = job.isFollowup ? 'followup' : 'review';
  return {
    jobId: job.id,
    jobType,
    kind: job.isQueued ? 'queued' : jobType,
    mrNumber: job.mrNumber,
    prefix: job.id.startsWith('gitlab') ? '!' : '#',
    subject: parseConventionalTitle(job.title).subject,
    project: job.project,
    url: job.url ?? '',
    isRunning: !job.isQueued,
    steps: job.steps.map((step) => ({ label: step.label, state: STEP_STATE[step.status] })),
    elapsedMilliseconds: Number.isNaN(startedAt) ? null : nowMilliseconds - startedAt,
  };
}

/** One banner per active job, the running ones first (legacy `buildLiveReviewsModel`). */
export function buildLiveReviews(
  jobs: readonly QueueJob[],
  nowMilliseconds: number,
): readonly LiveReview[] {
  return jobs
    .toSorted((left, right) => (left.isRunning ? 0 : 1) - (right.isRunning ? 0 : 1))
    .map((job) => liveReviewOf(job, nowMilliseconds));
}
