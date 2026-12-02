import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import { latestDiffStatsOf } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type { SheetReviewEvent } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import type {
  MergeRequestSheetViewModel,
  SheetHistoryViewModel,
  SheetOutcomeViewModel,
  SheetStatViewModel,
  TokenUsageViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/mergeRequestSheet.viewModel.js';
import { formatTokenCount } from '@/frontend/shared/format/tokenCount.js';
import { sanitizeHttpUrl } from '@/frontend/shared/foundation/html.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewOutcome } from '@/frontend/shared/quality/reviewOutcome.js';

const MINUTE_MILLISECONDS = 60_000;
const HOUR_MILLISECONDS = 3_600_000;
const DAY_MILLISECONDS = 86_400_000;

/** Legacy `formatTime`: relative under a day, then the local date. */
export function formatSheetTime(
  translator: Translator,
  dateText: string | null,
  nowMilliseconds: number,
): string {
  if (!dateText) return '-';
  const date = new Date(dateText);
  const elapsed = nowMilliseconds - date.getTime();
  const text = (key: string, parameters: TranslationParameters): string =>
    translator.translate(`pullRequestDetail.time.${key}`, parameters);
  if (elapsed < MINUTE_MILLISECONDS) return text('justNow', {});
  if (elapsed < HOUR_MILLISECONDS) {
    return text('minutesAgo', { minutes: Math.floor(elapsed / MINUTE_MILLISECONDS) });
  }
  if (elapsed < DAY_MILLISECONDS) {
    return text('hoursAgo', { hours: Math.floor(elapsed / HOUR_MILLISECONDS) });
  }
  return date.toLocaleDateString(translator.language() === 'fr' ? 'fr-FR' : 'en-US');
}

/** Legacy `formatDuration(null, null, totalMs)`. */
function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

function minutesOf(value: number | null): string {
  return value === null ? '—' : `${value} min`;
}

export type SheetScreen = {
  readonly sheet: TrackedMergeRequestSheet;
  readonly targetGrade: string;
  readonly nowMilliseconds: number;
};

/** Legacy `renderMrSheetContent` and `renderMergeRequestTokenUsage`. */
export class MergeRequestSheetPresenter implements Presenter<
  SheetScreen,
  MergeRequestSheetViewModel
> {
  constructor(private readonly translator: Translator) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`pullRequestDetail.${key}`, parameters);
  }

  present(screen: SheetScreen): MergeRequestSheetViewModel {
    const { sheet } = screen;
    const diff = latestDiffStatsOf(sheet);
    const stat = (cardClass: string, icon: string, labelKey: string, value: string) => ({
      cardClass,
      icon,
      label: this.text(`sheet.${labelKey}`),
      value,
      detail: null,
    });
    const keyStats: SheetStatViewModel[] = [
      stat('threads', 'message-circle', 'openThreads', String(sheet.openThreads)),
      stat(
        'duration',
        'clock',
        'reviewDuration',
        sheet.totalDurationMilliseconds === null
          ? '-'
          : formatDuration(sheet.totalDurationMilliseconds),
      ),
      {
        ...stat(
          'issues',
          'alert-triangle',
          'totalIssues',
          String(sheet.totalBlocking + sheet.totalWarnings),
        ),
        detail: `${sheet.totalBlocking} blocking, ${sheet.totalWarnings} warnings`,
      },
    ];
    return {
      closeLabel: 'Close',
      reference: `${sheet.platform === 'github' ? '#' : '!'}${sheet.mrNumber ?? ''}`,
      title: sheet.title,
      assignee: sheet.assignee
        ? { name: sheet.assignee, initial: sheet.assignee.charAt(0).toUpperCase() }
        : null,
      qualityLabel: this.text('sheet.qualityScore'),
      outcome: this.outcome(sheet.latestOutcome),
      target: this.text('sheet.target', { target: screen.targetGrade }),
      keyStats,
      diffStats: [
        stat('commits', 'git-commit', 'commits', diff ? String(diff.commitsCount) : '-'),
        stat('additions-card', 'plus', 'additions', diff ? `+${diff.additions}` : '-'),
        stat('deletions-card', 'minus', 'deletions', diff ? `-${diff.deletions}` : '-'),
      ],
      tokenUsageTitle: this.text('sheet.tokenUsage'),
      tokenUsageLoading: this.text('status.loading'),
      scoreTimelineTitle: this.text('sheet.scoreTimeline'),
      issuesBreakdownTitle: this.text('sheet.issuesBreakdown'),
      reviewHistoryTitle: this.text('sheet.reviewHistory'),
      history: this.history(sheet.reviews, screen.nowMilliseconds),
      detailsTitle: this.text('sheet.details'),
      details: [
        { icon: 'git-branch', label: 'Source', value: sheet.sourceBranch },
        { icon: 'git-merge', label: 'Target', value: sheet.targetBranch },
        {
          icon: 'calendar',
          label: this.text('sheet.date'),
          value: formatSheetTime(this.translator, sheet.createdAt, screen.nowMilliseconds),
        },
        ...(sheet.lastReviewAt
          ? [
              {
                icon: 'file-search',
                label: 'Last review',
                value: formatSheetTime(this.translator, sheet.lastReviewAt, screen.nowMilliseconds),
              },
            ]
          : []),
      ],
      mrId: sheet.id,
      followupLabel: this.text('button.followup'),
      approveLabel: sheet.sheetType === 'pending-approval' ? this.text('sheet.approve') : null,
      openLabel: this.text('button.open'),
      url: sanitizeHttpUrl(sheet.url),
    };
  }

  tokenUsage(usage: MergeRequestTokenUsage | null): TokenUsageViewModel {
    if (usage === null) return { kind: 'message', text: this.text('error.loading') };
    if (usage.isEmpty) return { kind: 'message', text: this.text('tokenUsage.mergeRequest.empty') };
    const columns = usage.showsRoles
      ? ['kind', 'role', 'model', 'duration', 'cacheRead', 'cost']
      : ['kind', 'model', 'duration', 'cacheRead', 'cost'];
    const cells = (
      kind: string,
      role: string,
      model: string,
      totals: MergeRequestTokenUsage['total'],
    ): string[] => [
      kind,
      ...(usage.showsRoles ? [role] : []),
      model,
      minutesOf(totals.durationMinutes),
      formatTokenCount(totals.cacheReadTokens),
      totals.costUsd,
    ];
    const signals: string[] = [];
    if (usage.cacheReadSharePercent !== null) {
      signals.push(
        this.text('tokenUsage.signal.cacheRead', { percent: usage.cacheReadSharePercent }),
      );
    }
    if (usage.costVsProjectMedian !== null) {
      signals.push(
        this.text('tokenUsage.signal.projectMedian', { ratio: usage.costVsProjectMedian }),
      );
    }
    return {
      kind: 'table',
      headers: columns.map((column) => this.text(`tokenUsage.column.${column}`)),
      rows: usage.sessions.map((session) =>
        cells(
          this.text(`tokenUsage.jobType.${session.jobType}`),
          session.role ?? '—',
          session.model,
          session,
        ),
      ),
      total: cells(this.text('tokenUsage.total'), '', '', usage.total),
      signals,
    };
  }

  private outcome(outcome: ReviewOutcome): SheetOutcomeViewModel | null {
    if (outcome.verdict === null) return null;
    return { grade: outcome.grade ?? '-', verdict: this.text(`verdict.${outcome.verdict}`) };
  }

  private history(
    reviews: readonly SheetReviewEvent[],
    nowMilliseconds: number,
  ): SheetHistoryViewModel {
    if (reviews.length === 0) return { kind: 'empty', text: this.text('sheet.noData') };
    return {
      kind: 'table',
      headers: ['type', 'date', 'score', 'blocking'].map((key) => this.text(`sheet.${key}`)),
      rows: reviews.toReversed().map((review) => ({
        typeClass: review.type,
        typeIcon: review.type === 'review' ? 'file-search' : 'refresh-cw',
        typeLabel: review.type === 'review' ? 'Review' : 'Follow-up',
        date: formatSheetTime(this.translator, review.timestamp, nowMilliseconds),
        score: this.outcome(review.outcome),
        blocking: review.blocking,
        isBlocking: review.blocking > 0,
      })),
    };
  }
}
