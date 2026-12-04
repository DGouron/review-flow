import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';

/** What the health pill reads of the worktree pool (legacy `worktreeHealth`). */
export type WorktreeHealth = {
  readonly activeCount: number;
  readonly totalSizeBytes: number;
  readonly degradedCount: number;
};

/** Shell port: the worktrees view publishes each loaded pool; the health pill reads it (`null` before the first). */
export interface WorktreeHealthPort extends ReadableValue<WorktreeHealth | null> {
  publish(health: WorktreeHealth): void;
}

export class PublishedWorktreeHealth
  extends ObservableValue<WorktreeHealth | null>
  implements WorktreeHealthPort
{
  constructor() {
    super(null);
  }

  publish(health: WorktreeHealth): void {
    this.set(health);
  }
}
