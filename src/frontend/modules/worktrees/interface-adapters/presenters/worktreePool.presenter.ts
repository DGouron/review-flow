import { worktreeSubject } from '@/frontend/modules/worktrees/entities/reviewTitle.js';
import type { PurgeOutcome } from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type {
  DegradedWorktree,
  LastSweep,
  Worktree,
  WorktreeGroup,
  WorktreePool,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import { cleanupKey } from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type {
  SweepState,
  WorktreePoolScreen,
} from '@/frontend/modules/worktrees/entities/worktreePoolScreen.js';
import { REPORT_RETENTION_DAYS } from '@/frontend/modules/worktrees/entities/worktreePoolScreen.js';
import type {
  DegradedSectionViewModel,
  PurgeToastViewModel,
  SweepStripViewModel,
  WorktreeCounterViewModel,
  WorktreeHeaderViewModel,
  WorktreePoolViewModel,
  WorktreeRowViewModel,
  WorktreeTableViewModel,
} from '@/frontend/modules/worktrees/interface-adapters/viewModels/worktreePool.viewModel.js';
import { formatBytes } from '@/frontend/shared/format/byteSize.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';

const SWEEP_BUTTON_CLASS = 'view-header-button is-primary';
const SWEEP_STATE_CLASS: Readonly<Record<SweepState, string>> = {
  idle: '',
  running: ' worktree-sweep-pending',
  conflict: ' worktree-sweep-conflict',
  failed: ' worktree-sweep-error',
};
const TABLE_COLUMNS = ['pr', 'status', 'size', 'lastWrite', 'path'];
const MILLISECONDS_PER_MINUTE = 60_000;

type PositionedWorktree = Worktree & Pick<WorktreeGroup, 'platform' | 'projectPath'>;

/** Legacy `renderWorktreeViewHtml` (SPEC-231) and the button states of the index inline script. */
export class WorktreePoolPresenter implements Presenter<WorktreePoolScreen, WorktreePoolViewModel> {
  constructor(private readonly translator: Translator) {}

  present(screen: WorktreePoolScreen): WorktreePoolViewModel {
    const { pool } = screen;
    if (pool === null) {
      return { kind: 'error', message: this.translate('worktrees.error.loading') };
    }
    return {
      kind: 'pool',
      header: this.presentHeader(screen),
      counters: this.presentCounters(pool),
      table: this.presentTable(pool, screen),
      sweepStrip: this.presentSweepStrip(pool, screen.nowMilliseconds),
      degraded: this.presentDegraded(pool.degraded, screen.refusedCleanups),
    };
  }

  presentPurgeOutcome(outcome: PurgeOutcome): PurgeToastViewModel {
    return outcome.kind === 'purged'
      ? {
          message: this.translate('worktrees.purge.done', { count: outcome.deletedCount }),
          tone: 'success',
        }
      : { message: this.translate('worktrees.purge.error'), tone: 'error' };
  }

  private presentHeader(screen: WorktreePoolScreen): WorktreeHeaderViewModel {
    return {
      title: this.translate('worktrees.view.title'),
      subtitle: this.translate('worktrees.view.subtitle'),
      sweepLabel: this.translate(
        screen.sweep === 'running' ? 'worktrees.sweep.running' : 'worktrees.sweep.now',
      ),
      sweepClassName: SWEEP_BUTTON_CLASS + SWEEP_STATE_CLASS[screen.sweep],
      purgeLabel: this.translate(screen.purgeArmed ? 'worktrees.purge.confirm' : 'worktrees.purge'),
      purgeClassName: screen.purgeArmed ? 'view-header-button is-armed' : 'view-header-button',
    };
  }

  private presentCounters(pool: WorktreePool): WorktreeCounterViewModel[] {
    const counters: ReadonlyArray<readonly [string, string]> = [
      ['total', String(pool.totalCount)],
      ['active', String(pool.activeCount)],
      ['idle', String(pool.idleCount)],
      ['stale', String(pool.staleCount)],
      ['disk', formatBytes(pool.totalSizeBytes)],
    ];
    return counters.map(([metric, value]) => ({
      metric,
      label: this.translate(`worktrees.stat.${metric}`),
      value,
    }));
  }

  private presentTable(pool: WorktreePool, screen: WorktreePoolScreen): WorktreeTableViewModel {
    if (pool.totalCount === 0) {
      return { kind: 'empty', message: this.translate('worktrees.empty') };
    }
    const worktrees: PositionedWorktree[] = pool.groups.flatMap((group) =>
      group.worktrees.map((worktree) => ({
        ...worktree,
        platform: group.platform,
        projectPath: group.projectPath,
      })),
    );
    return {
      kind: 'rows',
      headers: TABLE_COLUMNS.map((column) => this.translate(`worktrees.column.${column}`)),
      rows: worktrees.map((worktree) => this.presentRow(worktree, screen)),
    };
  }

  private presentRow(
    worktree: PositionedWorktree,
    screen: WorktreePoolScreen,
  ): WorktreeRowViewModel {
    const subject = worktreeSubject(screen.reviewTitles, worktree.projectPath, worktree.mrNumber);
    return {
      status: worktree.status,
      mergeRequestLabel: `${worktree.platform === 'gitlab' ? '!' : '#'}${worktree.mrNumber}`,
      subject: subject ?? worktree.projectPath,
      subjectClassName: subject ? 'worktree-subject' : 'worktree-subject tone-none',
      statusClassName: `wt-status is-${worktree.status} mono`,
      statusLabel: this.translate(`worktrees.status.${worktree.status}`),
      size: formatBytes(worktree.sizeBytes),
      writeAge: this.writeAge(worktree.ageSeconds),
      path: worktree.path,
      shortPath: shortPath(worktree.path),
    };
  }

  private presentSweepStrip(pool: WorktreePool, nowMilliseconds: number): SweepStripViewModel {
    return {
      ariaLabel: this.translate('worktrees.sweep.now'),
      facts: [
        { label: this.translate('worktrees.sweep.last'), value: this.lastSweep(pool.lastSweep) },
        {
          label: this.translate('worktrees.sweep.next'),
          value: this.nextSweep(pool.nextSweepAt, nowMilliseconds),
        },
        {
          label: this.translate('worktrees.retention'),
          value: this.translate('worktrees.retention.value', { days: REPORT_RETENTION_DAYS }),
        },
      ],
      healthyLabel: pool.degraded.length === 0 ? this.translate('worktrees.healthy') : null,
    };
  }

  private presentDegraded(
    degraded: readonly DegradedWorktree[],
    refusedCleanups: readonly string[],
  ): DegradedSectionViewModel | null {
    if (degraded.length === 0) return null;
    return {
      title: this.translate('worktrees.degraded', { count: degraded.length }),
      worktrees: degraded.map((worktree) => ({
        headline: `#${worktree.mrNumber} · ${worktree.reasonLabel}`,
        recommendedAction: worktree.recommendedAction,
        cleanupLabel: this.translate('worktrees.forceCleanup'),
        cleanupClassName: refusedCleanups.includes(cleanupKey(worktree))
          ? 'btn worktree-cleanup-failed'
          : 'btn',
        platform: worktree.platform,
        projectPath: worktree.projectPath,
        mrNumber: String(worktree.mrNumber),
      })),
    };
  }

  private lastSweep(lastSweep: LastSweep | null): string {
    if (lastSweep === null) return this.translate('worktrees.sweep.never');
    return this.translate('worktrees.sweep.lastValue', {
      date: new Date(lastSweep.ranAt).toLocaleString(),
      removed: lastSweep.removed,
      failures: lastSweep.failures,
    });
  }

  private nextSweep(nextSweepAt: string, nowMilliseconds: number): string {
    const nextMilliseconds = Date.parse(nextSweepAt);
    if (Number.isNaN(nextMilliseconds)) return nextSweepAt;
    const totalMinutes = Math.round((nextMilliseconds - nowMilliseconds) / MILLISECONDS_PER_MINUTE);
    if (totalMinutes <= 0) return this.translate('worktrees.sweep.imminent');
    return this.translate('worktrees.sweep.in', {
      hours: Math.floor(totalMinutes / 60),
      minutes: String(totalMinutes % 60).padStart(2, '0'),
    });
  }

  private writeAge(ageSeconds: number): string {
    const minutes = Math.max(0, Math.floor(ageSeconds / 60));
    if (minutes < 60) return this.translate('worktrees.age.minutes', { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return this.translate('worktrees.age.hours', { count: hours });
    return this.translate('worktrees.age.days', { count: Math.floor(hours / 24) });
  }

  private translate(key: string, parameters?: TranslationParameters): string {
    return this.translator.translate(key, parameters);
  }
}

function shortPath(path: string): string {
  const segments = path.split('/').filter(Boolean);
  return segments.length > 1 ? `…/${segments.at(-1)}` : path;
}
