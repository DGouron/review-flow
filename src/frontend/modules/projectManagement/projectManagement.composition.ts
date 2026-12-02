import { ProjectManagementController } from '@/frontend/modules/projectManagement/interface-adapters/controllers/projectManagement.controller.js';
import { ManagedRepositoriesHttpGateway } from '@/frontend/modules/projectManagement/interface-adapters/gateways/managedRepositories.http.gateway.js';
import { ManagePanelPresenter } from '@/frontend/modules/projectManagement/interface-adapters/presenters/managePanel.presenter.js';
import { AddRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/addRepository.usecase.js';
import { RemoveRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/removeRepository.usecase.js';
import { ToggleRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/toggleRepository.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type {
  ProjectSelectionPort,
  RepositoriesPort,
} from '@/frontend/shared/shell/projectSelection.js';

export type ProjectManagementModuleDependencies = {
  httpClient: HttpClient;
  scheduler: Scheduler;
  translator: Translator;
  repositories: RepositoriesPort;
  projectSelection: ProjectSelectionPort;
};

export function composeProjectManagement(
  dependencies: ProjectManagementModuleDependencies,
): ProjectManagementController {
  const repositoriesGateway = new ManagedRepositoriesHttpGateway(dependencies.httpClient);
  return new ProjectManagementController({
    addRepository: new AddRepositoryUseCase(repositoriesGateway),
    removeRepository: new RemoveRepositoryUseCase(repositoriesGateway),
    toggleRepository: new ToggleRepositoryUseCase(repositoriesGateway),
    presenter: new ManagePanelPresenter(dependencies.translator),
    repositories: dependencies.repositories,
    projectSelection: dependencies.projectSelection,
    scheduler: dependencies.scheduler,
  });
}
