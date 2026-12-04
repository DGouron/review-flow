import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { PendingReviewsGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class ConfirmPendingReviewUseCase implements UseCase<string, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: PendingReviewsGateway) {}

  async execute(pendingId: string): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.confirm(pendingId);
      return answer.ok
        ? { kind: 'pendingConfirmed' }
        : { kind: 'pendingConfirmRefused', message: answer.message };
    } catch {
      return { kind: 'pendingConfirmRefused', message: null };
    }
  }
}
