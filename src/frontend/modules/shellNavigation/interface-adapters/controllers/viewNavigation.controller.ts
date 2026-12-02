import type { ViewNavigationPresenter } from '@/frontend/modules/shellNavigation/interface-adapters/presenters/viewNavigation.presenter.js';
import { viewNavigationView } from '@/frontend/modules/shellNavigation/interface-adapters/views/viewNavigation.view.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer, PageControl } from '@/frontend/shared/shell/browserPorts.js';
import type {
  NavigationBadges,
  NavigationPort,
  ShellViewName,
} from '@/frontend/shared/shell/navigation.js';
import { parseShellView } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

export type ViewContainer = {
  readonly view: ShellViewName;
  readonly element: ShellElement;
};

export type ViewNavigationRegions = {
  /** The page: `data-action="view"` buttons may sit in any view. */
  readonly page: ActionRoot;
  readonly nav: ShellElement;
  readonly views: readonly ViewContainer[];
  readonly projectCount: ShellElement;
};

export type ViewNavigationControllerDependencies = {
  navigation: NavigationPort;
  badges: ReadableValue<NavigationBadges>;
  projectSelection: ReadableValue<ProjectSelection>;
  language: ReadableValue<Language>;
  presenter: ViewNavigationPresenter;
  pageControl: PageControl;
  icons: IconRenderer;
};

export class ViewNavigationController {
  constructor(private readonly dependencies: ViewNavigationControllerDependencies) {}

  mount(regions: ViewNavigationRegions): () => void {
    const { navigation, badges, projectSelection, language } = this.dependencies;
    const render = (): void => this.render(regions);
    const showActiveView = (): void => {
      const activeView = navigation.current();
      for (const container of regions.views)
        container.element.hidden = container.view !== activeView;
      this.dependencies.pageControl.scrollToTop();
      render();
    };
    showActiveView();
    const stops = [
      navigation.subscribe(showActiveView),
      badges.subscribe(render),
      projectSelection.subscribe(render),
      language.subscribe(render),
      delegateActions(regions.page, 'click', {
        view: (element) => navigation.show(parseShellView(element.dataset.view) ?? 'queue'),
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }

  private render(regions: ViewNavigationRegions): void {
    const viewModel = this.dependencies.presenter.present({
      activeView: this.dependencies.navigation.current(),
      badges: this.dependencies.badges.current(),
      isOverview: this.dependencies.projectSelection.current().kind === 'overview',
    });
    regions.projectCount.textContent = viewModel.projectCount;
    regions.projectCount.classList.toggle('hidden', viewModel.projectCountHidden);
    regions.nav.setAttribute('aria-label', viewModel.ariaLabel);
    if (setHtmlIfChanged(regions.nav, viewNavigationView(viewModel))) {
      this.dependencies.icons.refresh();
    }
  }
}
