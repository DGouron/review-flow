import type { OverviewGateway } from '@/frontend/modules/overview/entities/overview.gateway.js';
import type { Overview } from '@/frontend/modules/overview/entities/overview.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` keeps the current overview: the next realtime snapshot retries (legacy silent catch). */
export class LoadOverviewUseCase implements UseCase<void, Promise<Overview | null>> {
  constructor(private readonly overviewGateway: OverviewGateway) {}

  async execute(): Promise<Overview | null> {
    try {
      return await this.overviewGateway.fetchOverview();
    } catch {
      return null;
    }
  }
}
