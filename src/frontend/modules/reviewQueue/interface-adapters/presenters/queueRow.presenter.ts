import type {
  GradeCellViewModel,
  QueueRowViewModel,
  RowActionViewModel,
  WaitCellViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/reviewQueue.viewModel.js';
import { sanitizeHttpUrl } from '@/frontend/shared/foundation/html.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import type { PullRequestRow, RowReason } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { WaitUnits } from '@/frontend/shared/reviewSla/reviewSla.js';
import { formatSlaDuration, formatSlaOverrun } from '@/frontend/shared/reviewSla/reviewSla.js';

export type QueueRowInput = {
  readonly row: PullRequestRow;
  readonly isSelected: boolean;
  readonly isChecked: boolean;
  readonly isCursor: boolean;
  readonly isNudgeArmed: boolean;
  readonly isExplaining: boolean;
};

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const UNSELECTABLE_LANES = new Set(['review', 'pending']);

const REASON_TONE: Readonly<Record<RowReason['kind'], string>> = {
  parked: 'neutral',
  dormantChanges: 'warn',
  dormantReady: 'warn',
  openThreads: 'warn',
  changesRequested: 'warn',
  warningsLeft: 'warn',
  allResolved: 'ok',
  noFinding: 'ok',
  queued: 'neutral',
  followupRunning: 'neutral',
  reviewRunning: 'neutral',
  awaitingConfirmation: 'neutral',
  sizeBlocked: 'danger',
};

export function isSelectableRow(row: PullRequestRow): boolean {
  return !UNSELECTABLE_LANES.has(row.lane);
}

/** A GitHub pull request is approved on its files page (legacy `approvalUrlOf`). */
export function approvalUrlOf(url: string, prefix: string): string {
  const safeUrl = sanitizeHttpUrl(url);
  if (safeUrl === '#' || prefix !== '#') return safeUrl;
  return `${safeUrl.replace(/\/$/, '')}/files`;
}

/** One row of the queue table (legacy `renderRow` and its cells). */
export class QueueRowPresenter implements Presenter<QueueRowInput, QueueRowViewModel> {
  constructor(private readonly translator: Translator) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`reviewQueue.${key}`, parameters);
  }

  waitUnits(): WaitUnits {
    return { day: this.text('age.dayUnit'), month: this.text('age.monthUnit') };
  }

  present(input: QueueRowInput): QueueRowViewModel {
    const { row } = input;
    const number = `${row.prefix}${row.mrNumber}`;
    return {
      id: row.id,
      className: [
        'queue-row',
        input.isSelected ? 'is-selected' : '',
        input.isChecked ? 'is-checked' : '',
        input.isCursor ? 'is-cursor' : '',
      ]
        .filter(Boolean)
        .join(' '),
      checkbox: isSelectableRow(row)
        ? { label: this.text('action.selectRow', { number }), isChecked: input.isChecked }
        : null,
      grade: this.grade(row),
      number,
      subject: row.subject,
      breakingTitle: row.breaking ? this.text('chip.breaking') : null,
      scope: row.scope,
      author: row.author ? { username: row.author.username, label: row.author.label } : null,
      reason: { text: this.reasonText(row.reason), tone: REASON_TONE[row.reason.kind] },
      threads:
        row.threads.total > 0
          ? {
              text: `${row.threads.open}/${row.threads.total}`,
              tone: row.threads.open === 0 ? 'ok' : 'warn',
            }
          : null,
      wait: this.wait(row),
      action: this.action(row, input.isNudgeArmed),
      explain:
        row.lane === 'pending'
          ? null
          : {
              label: this.text('brief.explain'),
              ariaLabel: this.text('brief.explainRow', { number }),
              isBusy: input.isExplaining,
            },
      openLabel: this.text('action.open'),
      url: sanitizeHttpUrl(row.url),
    };
  }

  private reasonText(reason: RowReason): string {
    if (reason.kind === 'openThreads' || reason.kind === 'warningsLeft') {
      return this.text(`reason.${reason.kind}`, { count: reason.count });
    }
    if (reason.kind === 'sizeBlocked') {
      return this.text('reason.sizeBlocked', { lines: reason.lines, budget: reason.budget });
    }
    return this.text(`reason.${reason.kind}`);
  }

  private grade(row: PullRequestRow): GradeCellViewModel {
    if (row.lane === 'review') {
      const isRunning = row.jobStatus !== 'queued';
      return {
        kind: 'review',
        isRunning,
        title: this.text(isRunning ? 'status.running' : 'status.queued'),
      };
    }
    const { grade, verdict } = row.outcome;
    return {
      kind: 'grade',
      grade: grade ?? 'none',
      text: grade ?? '—',
      title:
        verdict === null
          ? this.text('grade.none')
          : this.text('grade.title', {
              grade: grade ?? '—',
              verdict: this.text(`verdict.${verdict}`),
            }),
    };
  }

  private wait(row: PullRequestRow): WaitCellViewModel {
    if (row.lane === 'review') {
      const isQueued = row.jobStatus === 'queued';
      return {
        kind: 'review',
        isRunning: !isQueued,
        text: this.text(isQueued ? 'status.queued' : 'status.running'),
      };
    }
    const units = this.waitUnits();
    const { sla } = row;
    if (!sla) {
      const wait = formatSlaDuration(row.idleDays * DAY_MILLISECONDS, units);
      return { kind: 'excluded', text: this.text('sla.excluded', { wait }) };
    }
    const elapsed = formatSlaDuration(sla.elapsedMilliseconds, units);
    const isBreach = sla.state === 'breach';
    return {
      kind: 'sla',
      state: sla.state,
      isBreach,
      label: isBreach ? formatSlaOverrun(sla.overrunMilliseconds, units) : elapsed,
      widthPercent: Math.max(0, Math.min(100, sla.percent)),
      title: this.text('sla.tooltip', {
        elapsed,
        target: `${sla.targetHours}h`,
        percent: sla.percent,
      }),
    };
  }

  private action(row: PullRequestRow, isNudgeArmed: boolean): RowActionViewModel {
    switch (row.lane) {
      case 'approve':
        return {
          kind: 'approve',
          href: approvalUrlOf(row.url, row.prefix),
          label: this.text('action.approve'),
          title: this.text('action.approveTitle'),
        };
      case 'fix':
        return { kind: 'followup', mrId: row.id, label: this.text('action.followup') };
      case 'pending':
        return {
          kind: 'pending',
          pendingId: row.pendingId ?? '',
          confirmLabel: this.text('action.confirm'),
          dismissLabel: this.text('action.dismiss'),
        };
      case 'oversized':
        return { kind: 'force', mrId: row.id, label: this.text('action.force') };
      case 'review':
        return {
          kind: 'review',
          jobId: row.jobId ?? '',
          mrNumber: row.mrNumber,
          tribunalLabel: row.jobId ? this.text('tribunal.cta') : null,
          cancelLabel: this.text('action.cancel'),
        };
      case 'parked':
        return { kind: 'unpark', mrId: row.id, label: this.text('action.unpark') };
      case 'dormant':
        return {
          kind: 'nudge',
          mrId: row.id,
          isArmed: isNudgeArmed,
          label: this.text(isNudgeArmed ? 'action.confirmNudge' : 'action.nudge'),
          parkLabel: this.text('action.park'),
        };
    }
  }
}
