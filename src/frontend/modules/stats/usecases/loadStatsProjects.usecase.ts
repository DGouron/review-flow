import type { StatsGateway } from '@/frontend/modules/stats/entities/stats.gateway.js';
import type { StatsProject } from '@/frontend/modules/stats/entities/statsProject.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** The project selector stays empty when the projects cannot be loaded. */
export class LoadStatsProjectsUseCase implements UseCase<void, Promise<readonly StatsProject[]>> {
  constructor(private readonly statsGateway: StatsGateway) {}

  async execute(): Promise<readonly StatsProject[]> {
    try {
      return await this.statsGateway.fetchProjects();
    } catch {
      return [];
    }
  }
}
