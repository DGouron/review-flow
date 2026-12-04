import type { ViewNavigationViewModel } from '@/frontend/modules/shellNavigation/interface-adapters/viewModels/viewNavigation.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { NavigationBadges, ShellViewName } from '@/frontend/shared/shell/navigation.js';
import { SHELL_VIEWS } from '@/frontend/shared/shell/navigation.js';

export type ViewNavigationInput = {
  readonly activeView: ShellViewName;
  readonly badges: NavigationBadges;
  readonly isOverview: boolean;
};

function countOf(view: ShellViewName, badges: NavigationBadges): number | null {
  const count =
    view === 'queue'
      ? badges.queue
      : view === 'team'
        ? badges.team
        : view === 'worktrees'
          ? badges.worktrees
          : 0;
  return count > 0 ? count : null;
}

export class ViewNavigationPresenter implements Presenter<
  ViewNavigationInput,
  ViewNavigationViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(input: ViewNavigationInput): ViewNavigationViewModel {
    return {
      ariaLabel: this.translator.translate('shellNavigation.views'),
      buttons: SHELL_VIEWS.map((view) => ({
        view,
        label: this.translator.translate(`shellNavigation.view.${view}`),
        className: view === input.activeView ? 'nav-button is-active' : 'nav-button',
        ariaCurrent: view === input.activeView ? 'page' : 'false',
        count: countOf(view, input.badges),
        isLive: view === 'tribunal' && input.badges.tribunalLive,
      })),
      projectCount: String(input.badges.queue),
      projectCountHidden: input.isOverview,
    };
  }
}
