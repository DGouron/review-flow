import type { MergeRequestBatch } from '@/frontend/modules/reviewQueue/entities/mergeRequestTarget.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class UnparkMergeRequestsUseCase implements UseCase<
  MergeRequestBatch,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(batch: MergeRequestBatch): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.unpark(batch.projectPath, batch.mrIds);
      return answer.success && answer.doneIds.length > 0
        ? { kind: 'unparked', unparkedIds: answer.doneIds }
        : { kind: 'unparkFailed' };
    } catch {
      return { kind: 'unparkFailed' };
    }
  }
}
