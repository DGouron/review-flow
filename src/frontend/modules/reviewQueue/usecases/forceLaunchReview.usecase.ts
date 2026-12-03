import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { MergeRequestTarget } from '@/frontend/modules/reviewQueue/usecases/triageMergeRequests.usecase.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class ForceLaunchReviewUseCase implements UseCase<
  MergeRequestTarget,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(target: MergeRequestTarget): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.forceStart(target.mrId, target.projectPath);
      return answer.success
        ? { kind: 'forceLaunched' }
        : { kind: 'forceLaunchRefused', error: answer.error };
    } catch {
      return { kind: 'forceLaunchRefused', error: null };
    }
  }
}
