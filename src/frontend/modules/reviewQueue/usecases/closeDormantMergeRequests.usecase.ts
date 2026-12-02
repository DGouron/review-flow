import { isCloseCommentValid } from '@/frontend/modules/reviewQueue/entities/dormantClose.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { MergeRequestBatch } from '@/frontend/modules/reviewQueue/usecases/triageMergeRequests.usecase.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type DormantCloseOrder = MergeRequestBatch & { readonly comment: string };

/** `invalidComment` sends nothing: the modal stays open with its error. */
export type DormantCloseResult =
  | { readonly kind: 'invalidComment' }
  | { readonly kind: 'done'; readonly outcome: QueueActionOutcome };

/** Legacy polite close (SPEC-238): the trimmed comment is posted on each pull request before closing it. */
export class CloseDormantMergeRequestsUseCase implements UseCase<
  DormantCloseOrder,
  Promise<DormantCloseResult>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(order: DormantCloseOrder): Promise<DormantCloseResult> {
    if (!isCloseCommentValid(order.comment)) return { kind: 'invalidComment' };
    try {
      const answer = await this.gateway.closeDormant(
        order.projectPath,
        order.mrIds,
        order.comment.trim(),
      );
      return {
        kind: 'done',
        outcome: {
          kind: 'dormantClosed',
          closedCount: answer.doneIds.length,
          failed: answer.failedCount > 0 || !answer.success,
          error: answer.error,
        },
      };
    } catch {
      return { kind: 'done', outcome: { kind: 'dormantCloseUnreachable' } };
    }
  }
}
