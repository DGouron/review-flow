import type { StatsGateway } from '@/frontend/modules/stats/entities/stats.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type RecalculationOutcome = 'started' | 'failed';

/** Recalculates the project stats and backfills missing diff stats from the platform. */
export class RecalculateStatsUseCase implements UseCase<string, Promise<RecalculationOutcome>> {
  constructor(private readonly statsGateway: StatsGateway) {}

  async execute(projectPath: string): Promise<RecalculationOutcome> {
    try {
      await this.statsGateway.requestRecalculation(projectPath);
      return 'started';
    } catch {
      return 'failed';
    }
  }
}
