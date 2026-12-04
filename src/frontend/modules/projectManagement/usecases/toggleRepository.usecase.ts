import type { ManagedRepositoriesGateway } from '@/frontend/modules/projectManagement/entities/managedRepositories.gateway.js';
import type { RepositoryOutcome } from '@/frontend/modules/projectManagement/entities/repositoryOutcome.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type RepositoryToggle = {
  readonly localPath: string;
  readonly enabled: boolean;
};

export class ToggleRepositoryUseCase implements UseCase<
  RepositoryToggle,
  Promise<RepositoryOutcome>
> {
  constructor(private readonly repositoriesGateway: ManagedRepositoriesGateway) {}

  async execute(toggle: RepositoryToggle): Promise<RepositoryOutcome> {
    try {
      return await this.repositoriesGateway.setEnabled(toggle.localPath, toggle.enabled);
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
