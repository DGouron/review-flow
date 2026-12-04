import type { MergeRequestTarget } from '@/frontend/modules/reviewQueue/entities/mergeRequestTarget.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class RequestFollowupUseCase implements UseCase<
  MergeRequestTarget,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(target: MergeRequestTarget): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.requestFollowup(target.mrId, target.projectPath);
      return answer.success
        ? { kind: 'followupRequested', mrNumber: answer.mrNumber }
        : { kind: 'followupRefused', error: answer.error };
    } catch {
      return { kind: 'followupUnreachable' };
    }
  }
}
