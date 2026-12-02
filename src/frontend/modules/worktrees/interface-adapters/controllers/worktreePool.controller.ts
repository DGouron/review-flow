import type {
  PurgeOutcome,
  ReviewTitlesGateway,
  SweepOutcome,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type {
  WorktreePool,
  WorktreeTotals,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import {
  changedMetricKeys,
  cleanupKey,
  parseCleanupTarget,
  worktreeTotals,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { SweepState } from '@/frontend/modules/worktrees/entities/worktreePoolScreen.js';
import type { WorktreePoolPresenter } from '@/frontend/modules/worktrees/interface-adapters/presenters/worktreePool.presenter.js';
import { worktreePoolView } from '@/frontend/modules/worktrees/interface-adapters/views/worktreePool.view.js';
import type { ForceWorktreeCleanupUseCase } from '@/frontend/modules/worktrees/usecases/forceWorktreeCleanup.usecase.js';
import type { LoadWorktreePoolUseCase } from '@/frontend/modules/worktrees/usecases/loadWorktreePool.usecase.js';
import type { PurgeExpiredReportsUseCase } from '@/frontend/modules/worktrees/usecases/purgeExpiredReports.usecase.js';
import type { SweepWorktreesUseCase } from '@/frontend/modules/worktrees/usecases/sweepWorktrees.usecase.js';
import type { WorktreePoolMotion } from '@/frontend/shared/browser/worktreePoolMotion.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionElement, ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { NavigationBadgesPort, ShellViewName } from '@/frontend/shared/shell/navigation.js';
import type { IntentChannel, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ReviewFilesChange } from '@/frontend/shared/shell/viewSlot.js';
import type { WorktreeHealthPort } from '@/frontend/shared/shell/worktreeHealth.js';

export const WORKTREE_POLL_MILLISECONDS = 5000;
export const BUTTON_FLASH_MILLISECONDS = 1200;
export const PURGE_ARMED_MILLISECONDS = 6000;

export type WorktreePoolControllerDependencies = {
  loadPool: LoadWorktreePoolUseCase;
  sweepWorktrees: SweepWorktreesUseCase;
  forceCleanup: ForceWorktreeCleanupUseCase;
  purgeReports: PurgeExpiredReportsUseCase;
  reviewTitles: ReviewTitlesGateway;
  presenter: WorktreePoolPresenter;
  scheduler: Scheduler;
  navigation: ReadableValue<ShellViewName>;
  navigationBadges: Pick<NavigationBadgesPort, 'publish'>;
  worktreeHealth: Pick<WorktreeHealthPort, 'publish'>;
  notifier: Notifier;
  language: ReadableValue<Language>;
  motion: WorktreePoolMotion;
  /** The review queue reloads its review files after a purge (legacy `fetchReviewFiles`). */
  reviewFilesChanged: Pick<IntentChannel<ReviewFilesChange>, 'request'>;
};

type Refresh = { readonly reveal: boolean };

const SWEEP_FLASH: Readonly<Record<SweepOutcome, SweepState>> = {
  swept: 'idle',
  'already-running': 'conflict',
  failed: 'failed',
  unreachable: 'idle',
};

/** `#worktree-section`: the always-on 5 s pool poll, the sweep, the forced cleanups and the purge. */
export class WorktreePoolController {
  private root: ViewRoot | null = null;
  private pool: WorktreePool | null = null;
  private loadFailed = false;
  private previousTotals: WorktreeTotals | null = null;
  private sweep: SweepState = 'idle';
  private purgeArmed = false;
  private readonly cleanupsInFlight = new Set<string>();
  private readonly refusedCleanups = new Set<string>();
  private readonly timers = new Set<Cancel>();
  private cancelSweepFlash: Cancel | null = null;
  private cancelPurgeDisarm: Cancel | null = null;

  constructor(private readonly dependencies: WorktreePoolControllerDependencies) {}

  mount(root: ViewRoot): () => void {
    this.root = root;
    const { scheduler, navigation, language } = this.dependencies;
    void this.refresh({ reveal: true });
    const stops = [
      scheduler.every(WORKTREE_POLL_MILLISECONDS, () => void this.refresh({ reveal: false })),
      navigation.subscribe((view) => {
        if (view === 'worktrees') void this.refresh({ reveal: true });
      }),
      language.subscribe(() => {
        if (this.pool !== null) void this.refresh({ reveal: false });
      }),
      delegateActions(root, 'click', {
        sweep: () => void this.runSweep(),
        'force-cleanup': (element) => void this.runCleanup(element),
        'purge-reports': () => this.pressPurge(),
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.timers.forEach((cancel) => cancel());
      this.timers.clear();
      this.root = null;
    };
  }

  private async refresh(refresh: Refresh): Promise<void> {
    let pool: WorktreePool;
    try {
      pool = await this.dependencies.loadPool.execute();
    } catch {
      this.loadFailed = true;
      if (this.pool === null) this.render();
      return;
    }
    if (this.root === null) return;
    this.pool = pool;
    this.dependencies.navigationBadges.publish({ worktrees: pool.totalCount });
    this.dependencies.worktreeHealth.publish({
      activeCount: pool.activeCount,
      totalSizeBytes: pool.totalSizeBytes,
      degradedCount: pool.degradedCount,
    });
    this.render();
    if (refresh.reveal) this.dependencies.motion.revealPool();
    const totals = worktreeTotals(pool);
    const changed = changedMetricKeys(this.previousTotals, totals);
    if (changed.length > 0) this.dependencies.motion.flashMetrics(changed);
    this.previousTotals = totals;
  }

  private async runSweep(): Promise<void> {
    if (this.sweep === 'running') return;
    this.setSweep('running');
    const outcome = await this.dependencies.sweepWorktrees.execute();
    this.setSweep(SWEEP_FLASH[outcome]);
    if (this.sweep !== 'idle') {
      this.cancelSweepFlash = this.schedule(BUTTON_FLASH_MILLISECONDS, () => this.setSweep('idle'));
    }
    await this.refresh({ reveal: true });
  }

  private setSweep(sweep: SweepState): void {
    this.cancelSweepFlash?.();
    this.cancelSweepFlash = null;
    this.sweep = sweep;
    this.render();
  }

  private async runCleanup(element: ActionElement): Promise<void> {
    const { platform, projectPath, mrNumber } = element.dataset;
    const target = parseCleanupTarget(platform ?? null, projectPath ?? null, mrNumber ?? null);
    if (target === null) return;
    const key = cleanupKey(target);
    if (this.cleanupsInFlight.has(key)) return;
    this.cleanupsInFlight.add(key);
    const outcome = await this.dependencies.forceCleanup.execute(target);
    this.cleanupsInFlight.delete(key);
    if (outcome === 'refused') this.flashRefusedCleanup(key);
    await this.refresh({ reveal: true });
  }

  private flashRefusedCleanup(key: string): void {
    this.refusedCleanups.add(key);
    this.render();
    this.schedule(BUTTON_FLASH_MILLISECONDS, () => {
      this.refusedCleanups.delete(key);
      this.render();
    });
  }

  private pressPurge(): void {
    if (this.purgeArmed) {
      void this.purge();
      return;
    }
    this.purgeArmed = true;
    this.cancelPurgeDisarm?.();
    this.cancelPurgeDisarm = this.schedule(PURGE_ARMED_MILLISECONDS, () => {
      this.purgeArmed = false;
      this.cancelPurgeDisarm = null;
      void this.refresh({ reveal: false });
    });
    void this.refresh({ reveal: false });
  }

  private async purge(): Promise<void> {
    this.purgeArmed = false;
    this.cancelPurgeDisarm?.();
    this.cancelPurgeDisarm = null;
    const outcome: PurgeOutcome = await this.dependencies.purgeReports.execute();
    const toast = this.dependencies.presenter.presentPurgeOutcome(outcome);
    this.dependencies.notifier.notify(toast.message, toast.tone);
    if (outcome.kind === 'purged') {
      this.dependencies.reviewFilesChanged.request({ cause: 'reportsPurged' });
    }
    await this.refresh({ reveal: false });
  }

  private schedule(delayMilliseconds: number, task: () => void): Cancel {
    const cancel = this.dependencies.scheduler.after(delayMilliseconds, () => {
      this.timers.delete(cancel);
      task();
    });
    this.timers.add(cancel);
    return () => {
      this.timers.delete(cancel);
      cancel();
    };
  }

  private render(): void {
    if (this.root === null) return;
    if (this.pool === null && !this.loadFailed) return;
    const viewModel = this.dependencies.presenter.present({
      pool: this.pool,
      nowMilliseconds: this.dependencies.scheduler.now(),
      reviewTitles: this.dependencies.reviewTitles.current(),
      sweep: this.sweep,
      purgeArmed: this.purgeArmed,
      refusedCleanups: [...this.refusedCleanups],
    });
    setHtmlIfChanged(this.root, worktreePoolView(viewModel));
  }
}
