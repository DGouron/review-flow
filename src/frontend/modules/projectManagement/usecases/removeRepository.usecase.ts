import type { ManagedRepositoriesGateway } from '@/frontend/modules/projectManagement/entities/managedRepositories.gateway.js';
import type { RepositoryOutcome } from '@/frontend/modules/projectManagement/entities/repositoryOutcome.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class RemoveRepositoryUseCase implements UseCase<string, Promise<RepositoryOutcome>> {
  constructor(private readonly repositoriesGateway: ManagedRepositoriesGateway) {}

  async execute(localPath: string): Promise<RepositoryOutcome> {
    try {
      return await this.repositoriesGateway.remove(localPath);
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
