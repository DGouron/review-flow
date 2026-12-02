import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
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
