import type { SidePanelState } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import {
  shownTab,
  visibleSelection,
} from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import type { SidePanelViewModel } from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/sidePanel.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';

export type SidePanelScreen = {
  readonly state: SidePanelState;
  readonly view: ShellViewName;
};

/** The drawer frame: open state, labels and tabs (legacy `renderSidePanel`, `renderPanelTabsHtml`). */
export class SidePanelPresenter implements Presenter<SidePanelScreen, SidePanelViewModel> {
  constructor(private readonly translator: Translator) {}

  private text(key: string): string {
    return this.translator.translate(`pullRequestDetail.${key}`);
  }

  present(screen: SidePanelScreen): SidePanelViewModel {
    const selection = visibleSelection(screen.state, screen.view);
    const showsPullRequest = shownTab(selection, screen.state.tab) === 'pr';
    return {
      isOpen: screen.state.isOpen,
      panelLabel: this.text('panel.label'),
      stepPreviousLabel: this.text('panel.stepPrevious'),
      stepNextLabel: this.text('panel.stepNext'),
      tabs: [
        {
          tab: 'pr',
          label: this.text('panel.tab.pr'),
          isActive: showsPullRequest,
          isDisabled: selection === null,
        },
        {
          tab: 'ember',
          label: `✦ ${this.text('panel.tab.ember')}`,
          isActive: !showsPullRequest,
          isDisabled: false,
        },
      ],
      showsPullRequest,
    };
  }
}
