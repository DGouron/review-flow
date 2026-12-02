import { ProjectSwitcherController } from '@/frontend/modules/projectSelection/interface-adapters/controllers/projectSwitcher.controller.js';
import {
  ProjectConfigHttpGateway,
  toProjectConfig,
} from '@/frontend/modules/projectSelection/interface-adapters/gateways/projectConfig.http.gateway.js';
import { ProjectTabStorageGateway } from '@/frontend/modules/projectSelection/interface-adapters/gateways/projectTab.storage.gateway.js';
import { RepositoriesHttpGateway } from '@/frontend/modules/projectSelection/interface-adapters/gateways/repositories.http.gateway.js';
import { ProjectFooterPresenter } from '@/frontend/modules/projectSelection/interface-adapters/presenters/projectFooter.presenter.js';
import { ProjectSwitcherPresenter } from '@/frontend/modules/projectSelection/interface-adapters/presenters/projectSwitcher.presenter.js';
import { OpenOverviewTabUseCase } from '@/frontend/modules/projectSelection/usecases/openOverviewTab.usecase.js';
import { OpenProjectTabUseCase } from '@/frontend/modules/projectSelection/usecases/openProjectTab.usecase.js';
import { RestoreProjectTabUseCase } from '@/frontend/modules/projectSelection/usecases/restoreProjectTab.usecase.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectSelection,
  ProjectSelectionPort,
  RepositoriesPort,
  Repository,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';

export type ProjectSelectionModuleDependencies = {
  httpClient: HttpClient;
  storage: BrowserStorage;
  translator: Translator;
  language: ReadableValue<Language>;
  popovers: ShellPopovers;
  icons: IconRenderer;
};

export type ProjectSelectionModule = {
  readonly controller: ProjectSwitcherController;
  readonly projectSelection: ProjectSelectionPort;
  readonly repositories: RepositoriesPort;
};

export function composeProjectSelection(
  dependencies: ProjectSelectionModuleDependencies,
): ProjectSelectionModule {
  const projectTabGateway = new ProjectTabStorageGateway(dependencies.storage);
  const selection = new ObservableValue<ProjectSelection>({ kind: 'overview' });
  const repositoryList = new ObservableValue<readonly Repository[]>([]);
  const controller = new ProjectSwitcherController({
    restoreProjectTab: new RestoreProjectTabUseCase(
      new RepositoriesHttpGateway(dependencies.httpClient),
      projectTabGateway,
    ),
    openProjectTab: new OpenProjectTabUseCase(
      new ProjectConfigHttpGateway(dependencies.httpClient),
      projectTabGateway,
    ),
    openOverviewTab: new OpenOverviewTabUseCase(projectTabGateway),
    switcherPresenter: new ProjectSwitcherPresenter(dependencies.translator),
    footerPresenter: new ProjectFooterPresenter(dependencies.translator),
    selection,
    repositories: repositoryList,
    popovers: dependencies.popovers,
    language: dependencies.language,
    icons: dependencies.icons,
  });
  const projectSelection: ProjectSelectionPort = {
    current: () => selection.current(),
    subscribe: (listener) => selection.subscribe(listener),
    selectProject: (path) => void controller.selectProject(path),
    selectOverview: () => controller.selectOverview(),
    applySavedConfig: (rawConfig) => controller.applySavedConfig(toProjectConfig(rawConfig)),
  };
  const repositories: RepositoriesPort = {
    current: () => repositoryList.current(),
    subscribe: (listener) => repositoryList.subscribe(listener),
    replace: (list) => repositoryList.set(list),
  };
  return { controller, projectSelection, repositories };
}
