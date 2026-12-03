import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { ReviewFilesGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class DeleteReviewFileUseCase implements UseCase<string, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: ReviewFilesGateway) {}

  async execute(filename: string): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.deleteReviewFile(filename);
      return answer.success
        ? { kind: 'reviewFileDeleted' }
        : { kind: 'reviewFileDeleteRefused', error: answer.error };
    } catch {
      return { kind: 'reviewFileDeleteUnreachable' };
    }
  }
}
