import type { ProjectStatsGateway } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Legacy `fetchProjectStats`, kept for the same requests and loading indicator; failures are silent. */
export class ReloadProjectStatsUseCase implements UseCase<string, Promise<void>> {
  constructor(private readonly projectStatsGateway: ProjectStatsGateway) {}

  async execute(projectPath: string): Promise<void> {
    try {
      await this.projectStatsGateway.reloadProjectStats(projectPath);
    } catch {
      return;
    }
  }
}
