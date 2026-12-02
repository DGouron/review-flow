import type { TrackingActionOutcome } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type TrackingNotice = {
  readonly action: 'toggleAutoFollowup' | 'approveMr';
  readonly outcome: TrackingActionOutcome;
};

/** The alerts of legacy `toggleAutoFollowup` / `approveMr` and the approval confirmation. */
export class TrackingNoticePresenter implements Presenter<TrackingNotice, string | null> {
  constructor(private readonly translator: Translator) {}

  /** `null` when the action went through (nothing to alert). */
  present(notice: TrackingNotice): string | null {
    const label = this.translator.translate(`pullRequestDetail.error.${notice.action}`);
    if (notice.outcome.outcome === 'done') return null;
    if (notice.outcome.outcome === 'unreachable') return label;
    return `${label}: ${notice.outcome.error ?? 'undefined'}`;
  }

  /** Legacy `confirm.approveMr` with `getMrLabel()` of the project platform. */
  approvalQuestion(platform: string | null): string {
    return this.translator.translate('pullRequestDetail.confirm.approveMr', {
      label: platform === 'github' ? 'PR' : 'MR',
    });
  }
}
