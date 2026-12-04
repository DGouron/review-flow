import type { TeamIntelligenceGateway } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` when the request or its payload fails: the view shows its failure state. */
export class LoadTeamIntelligenceUseCase implements UseCase<
  string,
  Promise<TeamIntelligence | null>
> {
  constructor(private readonly teamIntelligenceGateway: TeamIntelligenceGateway) {}

  async execute(projectPath: string): Promise<TeamIntelligence | null> {
    try {
      return await this.teamIntelligenceGateway.fetchTeamIntelligence(projectPath);
    } catch {
      return null;
    }
  }
}
