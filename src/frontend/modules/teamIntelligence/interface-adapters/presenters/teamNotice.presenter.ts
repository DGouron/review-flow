import type { TeamNotice } from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import type { TeamNoticeViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamChrome.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const UNKNOWN_REFUSAL = 'Error';

/** The toasts of the team view; the server refusal reason is shown as is, like legacy. */
export class TeamNoticePresenter implements Presenter<TeamNotice, TeamNoticeViewModel> {
  constructor(private readonly translator: Translator) {}

  present(notice: TeamNotice): TeamNoticeViewModel {
    switch (notice.kind) {
      case 'patternApplied':
        return { message: this.text('patterns.applied'), tone: 'success' };
      case 'patternRefused':
        return { message: notice.reason ?? UNKNOWN_REFUSAL, tone: 'error' };
      case 'snippetCopied':
        return { message: this.text('snippetCopied'), tone: 'success' };
      case 'actionPlanExported':
        return { message: this.text('exportCopied'), tone: 'success' };
    }
  }

  private text(key: string): string {
    return this.translator.translate(`teamIntelligence.${key}`);
  }
}
