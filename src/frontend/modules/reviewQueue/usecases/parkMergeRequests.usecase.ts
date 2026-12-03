import type { MergeRequestBatch } from '@/frontend/modules/reviewQueue/entities/mergeRequestTarget.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Parked only when the server parked at least one merge request. */
export class ParkMergeRequestsUseCase implements UseCase<
  MergeRequestBatch,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(batch: MergeRequestBatch): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.park(batch.projectPath, batch.mrIds);
      return answer.success && answer.doneIds.length > 0
        ? { kind: 'parked', parkedIds: answer.doneIds }
        : { kind: 'parkFailed' };
    } catch {
      return { kind: 'parkFailed' };
    }
  }
}
