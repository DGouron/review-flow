import type { ReviewFilesGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** The markdown of a review report, `null` when it could not be read. */
export class ReadReviewFileUseCase implements UseCase<string, Promise<string | null>> {
  constructor(private readonly gateway: ReviewFilesGateway) {}

  async execute(filename: string): Promise<string | null> {
    try {
      return await this.gateway.readReviewFile(filename);
    } catch {
      return null;
    }
  }
}
