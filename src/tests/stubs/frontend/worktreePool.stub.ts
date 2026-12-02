import type {
  CleanupOutcome,
  PurgeOutcome,
  ReportRetentionGateway,
  SweepOutcome,
  WorktreePoolGateway,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type {
  WorktreeCleanupTarget,
  WorktreePool,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { NavigationBadges, NavigationBadgesPort } from '@/frontend/shared/shell/navigation.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';

export class StubWorktreePoolGateway implements WorktreePoolGateway {
  pool: WorktreePool | Error = new WorktreePoolBuilder().build();
  sweepOutcome: SweepOutcome | Error = 'swept';
  cleanupOutcome: CleanupOutcome | Error = 'cleaned';
  cleanedTargets: WorktreeCleanupTarget[] = [];

  async fetchPool(): Promise<WorktreePool> {
    if (this.pool instanceof Error) throw this.pool;
    return this.pool;
  }

  async runSweep(): Promise<SweepOutcome> {
    if (this.sweepOutcome instanceof Error) throw this.sweepOutcome;
    return this.sweepOutcome;
  }

  async forceCleanup(target: WorktreeCleanupTarget): Promise<CleanupOutcome> {
    this.cleanedTargets.push(target);
    if (this.cleanupOutcome instanceof Error) throw this.cleanupOutcome;
    return this.cleanupOutcome;
  }
}

export class StubReportRetentionGateway implements ReportRetentionGateway {
  outcome: PurgeOutcome | Error = { kind: 'purged', deletedCount: 3 };

  async purgeExpiredReports(): Promise<PurgeOutcome> {
    if (this.outcome instanceof Error) throw this.outcome;
    return this.outcome;
  }
}

export class RecordingNavigationBadges implements Pick<NavigationBadgesPort, 'publish'> {
  published: Partial<NavigationBadges>[] = [];

  publish(update: Partial<NavigationBadges>): void {
    this.published.push(update);
  }
}
