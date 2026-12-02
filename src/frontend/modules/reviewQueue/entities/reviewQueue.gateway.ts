import type {
  MergeRequestTracking,
  PendingReview,
  QueueJob,
  ReviewFile,
  SizeBlock,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { QueueDensity } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';

/** Every gateway method rejects when the server cannot be reached. */

export type ActionAnswer = {
  readonly success: boolean;
  readonly error: string | null;
};

export type FollowupAnswer = ActionAnswer & { readonly mrNumber: string | null };

export type BatchAnswer = {
  readonly success: boolean;
  /** The merge request ids the server acted on. */
  readonly doneIds: readonly string[];
  readonly failedCount: number;
  readonly error: string | null;
};

export interface MergeRequestTrackingGateway {
  /** `null` when the server answers without `success`. */
  fetchTracking(projectPath: string): Promise<MergeRequestTracking | null>;
  requestFollowup(mrId: string, projectPath: string): Promise<FollowupAnswer>;
  nudge(projectPath: string, mrIds: readonly string[], language: Language): Promise<BatchAnswer>;
  park(projectPath: string, mrIds: readonly string[]): Promise<BatchAnswer>;
  unpark(projectPath: string, mrIds: readonly string[]): Promise<BatchAnswer>;
  syncThreads(projectPath: string): Promise<ActionAnswer>;
  markAsMerged(mrId: string, projectPath: string | null): Promise<ActionAnswer>;
  closeDormant(
    projectPath: string,
    mrIds: readonly string[],
    comment: string,
  ): Promise<BatchAnswer>;
  forceStart(mrId: string, projectPath: string): Promise<ActionAnswer>;
}

/** `ok` follows the HTTP status; `message` is the server's explanation when refused. */
export type PendingAnswer = {
  readonly ok: boolean;
  readonly message: string | null;
};

export interface PendingReviewsGateway {
  fetchPendingReviews(): Promise<readonly PendingReview[]>;
  confirm(pendingId: string): Promise<PendingAnswer>;
  dismiss(pendingId: string): Promise<PendingAnswer>;
}

export interface SizeBlocksGateway {
  fetchSizeBlocks(): Promise<readonly SizeBlock[]>;
}

export type CancelAnswer =
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'already-completed' }
  | { readonly kind: 'refused'; readonly error: string | null };

export interface ReviewCancellationGateway {
  cancel(jobId: string, projectPath: string | null): Promise<CancelAnswer>;
}

export interface ReviewFilesGateway {
  /** Every enabled project's files when `projectPath` is `null`. */
  fetchReviewFiles(projectPath: string | null): Promise<readonly ReviewFile[]>;
  readReviewFile(filename: string): Promise<string>;
  deleteReviewFile(filename: string): Promise<ActionAnswer>;
}

export interface ProjectRemotesGateway {
  /** The git remote of a known project, `null` when unknown or without remote. */
  remoteUrlOf(projectPath: string): Promise<string | null>;
}

export interface QueueDensityGateway {
  read(): QueueDensity;
  write(density: QueueDensity): void;
}

export interface ActiveJobsGateway {
  current(): readonly QueueJob[];
  onChange(listener: () => void): () => void;
}

export interface QueueEventsGateway {
  /** Realtime `state`: the server state changed, the tracked merge requests are reloaded. */
  onServerState(listener: () => void): () => void;
  onPendingReviewsChanged(listener: () => void): () => void;
}
