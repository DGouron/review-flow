import type { ReviewFile } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { ReviewFilesGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` keeps the previous list. */
export class LoadReviewFilesUseCase implements UseCase<
  string | null,
  Promise<readonly ReviewFile[] | null>
> {
  constructor(private readonly gateway: ReviewFilesGateway) {}

  async execute(projectPath: string | null): Promise<readonly ReviewFile[] | null> {
    try {
      return await this.gateway.fetchReviewFiles(projectPath);
    } catch {
      return null;
    }
  }
}
