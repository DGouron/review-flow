import type {
  ProjectTabGateway,
  RepositoriesGateway,
} from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import { OVERVIEW_TAB_ID } from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

export type RestoredProjectTab = {
  readonly repositories: readonly Repository[];
  /** The remembered project when it is still known, `null` for the overview. */
  readonly projectPath: string | null;
};

export class RestoreProjectTabUseCase implements UseCase<void, Promise<RestoredProjectTab>> {
  constructor(
    private readonly repositoriesGateway: RepositoriesGateway,
    private readonly projectTabGateway: ProjectTabGateway,
  ) {}

  async execute(): Promise<RestoredProjectTab> {
    const repositories = await this.fetchRepositoriesOrNone();
    const rememberedTab = this.projectTabGateway.readActiveTab();
    const isKnownProject =
      rememberedTab !== null &&
      rememberedTab !== OVERVIEW_TAB_ID &&
      repositories.some((repository) => repository.localPath === rememberedTab);
    return { repositories, projectPath: isKnownProject ? rememberedTab : null };
  }

  private async fetchRepositoriesOrNone(): Promise<readonly Repository[]> {
    try {
      return await this.repositoriesGateway.fetchRepositories();
    } catch {
      return [];
    }
  }
}
