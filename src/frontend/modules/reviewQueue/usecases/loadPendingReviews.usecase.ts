import type { PendingReview } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { PendingReviewsGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` keeps the previous list. */
export class LoadPendingReviewsUseCase implements UseCase<
  void,
  Promise<readonly PendingReview[] | null>
> {
  constructor(private readonly gateway: PendingReviewsGateway) {}

  async execute(): Promise<readonly PendingReview[] | null> {
    try {
      return await this.gateway.fetchPendingReviews();
    } catch {
      return null;
    }
  }
}
