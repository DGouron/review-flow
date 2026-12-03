import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { PendingReviewsGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class DismissPendingReviewUseCase implements UseCase<string, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: PendingReviewsGateway) {}

  async execute(pendingId: string): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.dismiss(pendingId);
      return answer.ok
        ? { kind: 'pendingDismissed' }
        : { kind: 'pendingDismissRefused', message: answer.message };
    } catch {
      return { kind: 'pendingDismissRefused', message: null };
    }
  }
}
