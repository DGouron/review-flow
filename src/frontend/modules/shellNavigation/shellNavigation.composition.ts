import { ViewNavigationController } from '@/frontend/modules/shellNavigation/interface-adapters/controllers/viewNavigation.controller.js';
import { ActiveViewStorageGateway } from '@/frontend/modules/shellNavigation/interface-adapters/gateways/activeView.storage.gateway.js';
import { ViewNavigationPresenter } from '@/frontend/modules/shellNavigation/interface-adapters/presenters/viewNavigation.presenter.js';
import { ShowViewUseCase } from '@/frontend/modules/shellNavigation/usecases/showView.usecase.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer, PageControl } from '@/frontend/shared/shell/browserPorts.js';
import type {
  NavigationBadges,
  NavigationBadgesPort,
  NavigationPort,
  ShellViewName,
} from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';

export type ShellNavigationModuleDependencies = {
  storage: BrowserStorage;
  translator: Translator;
  language: ReadableValue<Language>;
  projectSelection: ReadableValue<ProjectSelection>;
  pageControl: PageControl;
  icons: IconRenderer;
};

export type ShellNavigationModule = {
  readonly controller: ViewNavigationController;
  readonly navigation: NavigationPort;
  readonly navigationBadges: NavigationBadgesPort;
};

const NO_BADGES: NavigationBadges = { queue: 0, team: 0, worktrees: 0, tribunalLive: false };

export function composeShellNavigation(
  dependencies: ShellNavigationModuleDependencies,
): ShellNavigationModule {
  const activeViewGateway = new ActiveViewStorageGateway(dependencies.storage);
  const showView = new ShowViewUseCase(activeViewGateway);
  const activeView = new ObservableValue<ShellViewName>(activeViewGateway.read());
  const badges = new ObservableValue<NavigationBadges>(NO_BADGES);
  const navigation: NavigationPort = {
    current: () => activeView.current(),
    subscribe: (listener) => activeView.subscribe(listener),
    show: (view) => activeView.set(showView.execute(view)),
  };
  const navigationBadges: NavigationBadgesPort = {
    current: () => badges.current(),
    subscribe: (listener) => badges.subscribe(listener),
    publish: (update) => badges.set({ ...badges.current(), ...update }),
  };
  const controller = new ViewNavigationController({
    navigation,
    badges: navigationBadges,
    projectSelection: dependencies.projectSelection,
    language: dependencies.language,
    presenter: new ViewNavigationPresenter(dependencies.translator),
    pageControl: dependencies.pageControl,
    icons: dependencies.icons,
  });
  return { controller, navigation, navigationBadges };
}
