import type { RepositoryListGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

/** After a save, the repositories again (SLA counts may change); none when unreachable, like legacy. */
export class ReloadRepositoriesUseCase implements UseCase<void, Promise<readonly Repository[]>> {
  constructor(private readonly repositoryListGateway: RepositoryListGateway) {}

  async execute(): Promise<readonly Repository[]> {
    try {
      return await this.repositoryListGateway.fetchRepositories();
    } catch {
      return [];
    }
  }
}
