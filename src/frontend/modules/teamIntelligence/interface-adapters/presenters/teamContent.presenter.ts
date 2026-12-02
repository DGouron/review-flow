import type { TeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import type {
  TeamContent,
  TeamTab,
} from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import type { TeamFlowPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamFlow.presenter.js';
import type { TeamSupportPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamSupport.presenter.js';
import type {
  TeamBoardViewModel,
  TeamContentViewModel,
  TeamTabViewModel,
} from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamContent.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const TEAM_TABS: readonly TeamTab[] = ['flow', 'support'];

/** `#team-tab-content` (legacy `renderTeamViewHtml` and the placeholders of the inline script). */
export class TeamContentPresenter implements Presenter<TeamContent, TeamContentViewModel> {
  constructor(
    private readonly translator: Translator,
    private readonly flowPresenter: TeamFlowPresenter,
    private readonly supportPresenter: TeamSupportPresenter,
  ) {}

  present(content: TeamContent): TeamContentViewModel {
    switch (content.kind) {
      case 'loading':
        return { kind: 'loading', text: this.text('loading') };
      case 'initial':
      case 'failed':
      case 'cleared':
        return { kind: content.kind, text: this.text('noData') };
      case 'board':
        return this.board(content.board, content.activeTab);
    }
  }

  private text(key: string): string {
    return this.translator.translate(`teamIntelligence.${key}`);
  }

  private board(board: TeamBoard, activeTab: TeamTab): TeamBoardViewModel {
    return {
      kind: 'board',
      tabsLabel: this.text('tabs.label'),
      exportLabel: this.text('export'),
      tabs: TEAM_TABS.map((tab) => this.tab(tab, activeTab)),
      flowPanelHidden: activeTab !== 'flow',
      supportPanelHidden: activeTab !== 'support',
      flow: this.flowPresenter.present(board),
      members: this.supportPresenter.present(board),
    };
  }

  private tab(tab: TeamTab, activeTab: TeamTab): TeamTabViewModel {
    const isActive = tab === activeTab;
    return {
      id: `team-tab-${tab}`,
      tab,
      panelId: `team-panel-${tab}`,
      className: `team-tab${isActive ? ' active' : ''}`,
      ariaSelected: isActive ? 'true' : 'false',
      label: this.text(`tab.${tab}`),
    };
  }
}
