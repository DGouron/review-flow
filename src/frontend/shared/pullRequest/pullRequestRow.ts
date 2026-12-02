import type { ReviewOutcome } from '@/frontend/shared/quality/reviewOutcome.js';
import type { ReviewSlaStatus } from '@/frontend/shared/reviewSla/reviewSla.js';

export const QUEUE_LANES = [
  'approve',
  'fix',
  'pending',
  'oversized',
  'review',
  'dormant',
  'parked',
] as const;

/** Who must act next: you approve, the author fixes, you confirm, the AI reviews, nobody (dormant, parked). */
export type QueueLane = (typeof QUEUE_LANES)[number];

export function parseQueueLane(value: unknown): QueueLane | null {
  return QUEUE_LANES.find((lane) => lane === value) ?? null;
}

export type PullRequestPlatform = 'gitlab' | 'github';

export type RowAuthor = {
  readonly username: string;
  /** The display name when the platform sent one, else the username. */
  readonly label: string;
  readonly initials: string;
};

/** Why the row sits in its lane (legacy `queue.reason.*`). */
export type RowReason =
  | { readonly kind: 'parked' }
  | { readonly kind: 'dormantChanges' }
  | { readonly kind: 'dormantReady' }
  | { readonly kind: 'openThreads'; readonly count: number }
  | { readonly kind: 'changesRequested' }
  | { readonly kind: 'warningsLeft'; readonly count: number }
  | { readonly kind: 'allResolved' }
  | { readonly kind: 'noFinding' }
  | { readonly kind: 'queued' }
  | { readonly kind: 'followupRunning' }
  | { readonly kind: 'reviewRunning' }
  | { readonly kind: 'awaitingConfirmation' }
  | { readonly kind: 'sizeBlocked'; readonly lines: number; readonly budget: number };

export type RowThreads = {
  readonly open: number;
  readonly total: number;
};

/** One pull request of the review queue (legacy row of `buildReviewQueueModel`). */
export type PullRequestRow = {
  /** Tracked id, `pending:<identifier>` for a pending review, or the job id of an untracked review. */
  readonly id: string;
  readonly lane: QueueLane;
  readonly sourceLane: QueueLane;
  readonly mrNumber: number;
  readonly platform: PullRequestPlatform;
  /** `!` on GitLab, `#` on GitHub. */
  readonly prefix: '!' | '#';
  readonly rawTitle: string;
  readonly subject: string;
  readonly scope: string | null;
  readonly breaking: boolean;
  readonly url: string;
  readonly author: RowAuthor | null;
  readonly reason: RowReason;
  readonly threads: RowThreads;
  readonly lastActivity: string | null;
  readonly idleDays: number;
  /** Only the active lanes (`approve`, `fix`, `pending`, `oversized`, `review`) carry an SLA. */
  readonly sla: ReviewSlaStatus | null;
  readonly parkedAt: string | null;
  readonly outcome: ReviewOutcome;
  readonly jobId: string | null;
  readonly jobStatus: 'queued' | 'running' | null;
  readonly pendingId: string | null;
};
