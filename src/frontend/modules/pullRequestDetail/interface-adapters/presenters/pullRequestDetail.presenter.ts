import type { ActiveEngine } from '@/frontend/modules/pullRequestDetail/entities/activeEngine.js';
import type { BriefState } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type { PullRequestDetail } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.js';
import type { PullRequestBriefPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestBrief.presenter.js';
import type {
  DetailAuthorViewModel,
  PanelActionViewModel,
  PanelButtonViewModel,
  PullRequestDetailViewModel,
  SlaDetailViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/pullRequestDetail.viewModel.js';
import { sanitizeHttpUrl } from '@/frontend/shared/foundation/html.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import { idleAgeOf } from '@/frontend/shared/pullRequest/idleAge.js';
import type { ReviewSlaStatus, WaitUnits } from '@/frontend/shared/reviewSla/reviewSla.js';
import { formatSlaDuration, formatSlaOverrun } from '@/frontend/shared/reviewSla/reviewSla.js';

export type DetailScreen = {
  readonly detail: PullRequestDetail;
  readonly brief: BriefState;
  readonly engine: ActiveEngine;
};

const SLA_ICONS: Readonly<Record<string, string>> = {
  breach: 'alert-circle',
  warn: 'alert-triangle',
  ok: 'check-circle',
};

function button(
  action: string,
  className: string,
  label: string,
  data: Partial<Pick<PanelButtonViewModel, 'mrId' | 'jobId' | 'mrNumber' | 'iconName'>>,
): PanelButtonViewModel {
  return {
    kind: 'button',
    action,
    className,
    label,
    iconName: data.iconName ?? null,
    mrId: data.mrId ?? null,
    jobId: data.jobId ?? null,
    mrNumber: data.mrNumber ?? null,
  };
}

/** Legacy `renderPrDetailHtml` with `renderSlaDetailProgress` and the brief slot. */
export class PullRequestDetailPresenter implements Presenter<
  DetailScreen,
  PullRequestDetailViewModel
> {
  constructor(
    private readonly translator: Translator,
    private readonly briefPresenter: PullRequestBriefPresenter,
  ) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`pullRequestDetail.${key}`, parameters);
  }

  present(screen: DetailScreen): PullRequestDetailViewModel {
    const { detail } = screen;
    return {
      reference: `${detail.prefix}${detail.mrNumber}`,
      subject: detail.subject,
      author: this.author(detail),
      scope: detail.scope,
      lastActivity:
        detail.lane === 'review'
          ? null
          : this.text('panel.lastActivity', { age: this.idleAge(detail.idleDays) }),
      branches: detail.branches ? this.text('panel.branches', detail.branches) : null,
      requestedBy: detail.requestedBy
        ? this.text('panel.requestedBy', { name: detail.requestedBy })
        : null,
      sla: detail.sla ? this.sla(detail.sla) : null,
      gradeClass: `grade grade-lg grade-${detail.grade ?? 'none'}`,
      gradeText: detail.grade ?? '—',
      verdictTitle:
        detail.verdict === null
          ? this.text('panel.noVerdict')
          : this.text(`verdict.${detail.verdict}`),
      passes: this.text('panel.passes', { reviews: detail.reviews, followups: detail.followups }),
      stats: [
        { label: this.text('panel.stat.blocking'), value: detail.blocking },
        { label: this.text('panel.stat.warnings'), value: detail.warnings },
        { label: this.text('panel.stat.openThreads'), value: detail.openThreads },
        { label: this.text('panel.stat.totalThreads'), value: detail.totalThreads },
      ],
      actions: this.actions(detail),
      autoFollowup: detail.isTracked
        ? {
            mrId: detail.id,
            label: this.text('panel.autoFollowup'),
            isChecked: detail.autoFollowup,
          }
        : null,
      nextLabel: this.text('panel.next'),
      nextText: this.text(`panel.next.${detail.nextStep}`),
      brief: this.briefPresenter.present({ brief: screen.brief, engine: screen.engine }),
    };
  }

  private author(detail: PullRequestDetail): DetailAuthorViewModel {
    if (!detail.author) return { kind: 'unknown', label: this.text('queue.author.unknown') };
    return { kind: 'known', initials: detail.author.initials, label: detail.author.label };
  }

  private idleAge(idleDays: number): string {
    const age = idleAgeOf(idleDays);
    if (age.kind === 'days' || age.kind === 'months') {
      return this.text(`queue.age.${age.kind}`, { count: age.count });
    }
    return this.text(`queue.age.${age.kind}`);
  }

  private sla(sla: ReviewSlaStatus): SlaDetailViewModel {
    const units: WaitUnits = {
      day: this.text('queue.age.dayUnit'),
      month: this.text('queue.age.monthUnit'),
    };
    const elapsed = formatSlaDuration(sla.elapsedMilliseconds, units);
    const overrun = formatSlaOverrun(sla.overrunMilliseconds, units);
    const target = `${sla.targetHours}h`;
    const badges: Readonly<Record<string, string>> = {
      breach: this.text('panel.sla.breachBadge', { overrun }),
      warn: this.text('panel.sla.warnBadge', { percent: sla.percent }),
      ok: this.text('panel.sla.okBadge', { percent: sla.percent }),
    };
    return {
      state: sla.state,
      iconName: SLA_ICONS[sla.state],
      title: this.text('panel.sla.title', { target }),
      badge: badges[sla.state],
      summary:
        sla.state === 'breach'
          ? this.text('panel.sla.breachSummary', { elapsed, target, overrun })
          : this.text('panel.sla.summary', { elapsed, target, percent: sla.percent }),
      fillPercent: Math.max(0, Math.min(100, sla.percent)),
      warningPercent: sla.warningPercent,
    };
  }

  private actions(detail: PullRequestDetail): PanelActionViewModel[] {
    const mrId = detail.id;
    const actions: PanelActionViewModel[] = [];
    if (detail.lane === 'fix' || (detail.lane === 'approve' && detail.warnings > 0)) {
      actions.push(button('followup', 'btn', this.text('queue.action.followup'), { mrId }));
    }
    if (detail.isTracked) {
      if (detail.lane === 'parked') {
        actions.push(button('unpark', 'btn', this.text('queue.action.unpark'), { mrId }));
      } else if (detail.lane !== 'review') {
        actions.push(button('park', 'btn btn-ghost', this.text('queue.action.park'), { mrId }));
      }
      actions.push(
        button('mark-merged', 'btn btn-ghost', this.text('panel.markMerged'), {
          mrId,
          mrNumber: detail.mrNumber,
        }),
        button('open-history', 'btn btn-ghost', this.text('panel.history'), {
          mrId,
          iconName: 'history',
        }),
      );
    }
    if (detail.jobId || detail.isTracked) {
      actions.push(
        button('open-tribunal', 'btn btn-ghost', this.text('tribunal.cta'), {
          jobId: detail.jobId ?? '',
          mrNumber: detail.mrNumber,
        }),
      );
    }
    actions.push({
      kind: 'link',
      url: sanitizeHttpUrl(detail.url),
      label: this.text('queue.action.open'),
    });
    return actions;
  }
}
