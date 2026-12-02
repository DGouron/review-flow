import { localPathProblem } from '@/frontend/modules/projectManagement/entities/localPath.js';
import type { ManagedRepositoriesGateway } from '@/frontend/modules/projectManagement/entities/managedRepositories.gateway.js';
import type { RepositoryOutcome } from '@/frontend/modules/projectManagement/entities/repositoryOutcome.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Adds the project at the typed path, trimmed; an empty or relative path never reaches the server. */
export class AddRepositoryUseCase implements UseCase<string, Promise<RepositoryOutcome>> {
  constructor(private readonly repositoriesGateway: ManagedRepositoriesGateway) {}

  async execute(rawInput: string): Promise<RepositoryOutcome> {
    const problem = localPathProblem(rawInput);
    if (problem !== null) return { kind: 'invalid', problem };
    try {
      return await this.repositoriesGateway.add(rawInput.trim());
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
