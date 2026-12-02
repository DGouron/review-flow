import type { ReviewTitle } from '@/frontend/modules/worktrees/entities/reviewTitle.js';
import type {
  WorktreeCleanupTarget,
  WorktreePool,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';

/** `unreachable`: the request itself failed (the legacy then showed no flash). */
export type SweepOutcome = 'swept' | 'already-running' | 'failed' | 'unreachable';

export type CleanupOutcome = 'cleaned' | 'refused' | 'unreachable';

export type PurgeOutcome =
  | { readonly kind: 'purged'; readonly deletedCount: number }
  | { readonly kind: 'failed' };

export interface WorktreePoolGateway {
  /** Rejects when the server cannot be reached or answers an error. */
  fetchPool(): Promise<WorktreePool>;
  /** Rejects when the server cannot be reached. */
  runSweep(): Promise<SweepOutcome>;
  /** Rejects when the server cannot be reached. */
  forceCleanup(target: WorktreeCleanupTarget): Promise<CleanupOutcome>;
}

export interface ReportRetentionGateway {
  /** Rejects when the server cannot be reached. */
  purgeExpiredReports(): Promise<PurgeOutcome>;
}

export interface ReviewTitlesGateway {
  current(): readonly ReviewTitle[];
}
