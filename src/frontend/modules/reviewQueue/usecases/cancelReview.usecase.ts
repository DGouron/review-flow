import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { ReviewCancellationGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type ReviewJobTarget = {
  readonly jobId: string;
  readonly projectPath: string | null;
};

export class CancelReviewUseCase implements UseCase<ReviewJobTarget, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: ReviewCancellationGateway) {}

  async execute(target: ReviewJobTarget): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.cancel(target.jobId, target.projectPath);
      if (answer.kind === 'cancelled') return { kind: 'reviewCancelled' };
      if (answer.kind === 'already-completed') return { kind: 'reviewAlreadyCompleted' };
      return { kind: 'cancelRefused', error: answer.error };
    } catch {
      return { kind: 'cancelRefused', error: null };
    }
  }
}
