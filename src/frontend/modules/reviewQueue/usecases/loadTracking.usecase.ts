import type { MergeRequestTracking } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { EMPTY_TRACKING } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/**
 * The tracked merge requests of a project; without a project nothing is tracked.
 * `null` keeps the previous data (refused answer or unreachable server, like legacy).
 */
export class LoadTrackingUseCase implements UseCase<
  string | null,
  Promise<MergeRequestTracking | null>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(projectPath: string | null): Promise<MergeRequestTracking | null> {
    if (projectPath === null) return EMPTY_TRACKING;
    try {
      return await this.gateway.fetchTracking(projectPath);
    } catch {
      return null;
    }
  }
}
