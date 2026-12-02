import type { ReviewTitle } from '@/frontend/modules/worktrees/entities/reviewTitle.js';
import type { WorktreePool } from '@/frontend/modules/worktrees/entities/worktreePool.js';

/** `conflict` and `failed` are the brief flashes that follow a sweep refused by the server. */
export type SweepState = 'idle' | 'running' | 'conflict' | 'failed';

/** What the worktree view shows at one instant: the last loaded pool and the transient button states. */
export type WorktreePoolScreen = {
  /** `null` until a pool was loaded once: the view then reads as a loading error. */
  readonly pool: WorktreePool | null;
  readonly nowMilliseconds: number;
  readonly reviewTitles: readonly ReviewTitle[];
  readonly sweep: SweepState;
  readonly purgeArmed: boolean;
  /** `cleanupKey` of the worktrees whose last forced cleanup was refused, while their flash lasts. */
  readonly refusedCleanups: readonly string[];
};

export const REPORT_RETENTION_DAYS = 14;
