import type { NoteCommentPostGateway } from '@/modules/platform-integration/entities/noteComment/noteCommentPost.gateway.js';
import type { ReviewRequestCloseGateway } from '@/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.js';
import { DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE } from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export interface CloseDormantMergeRequestsInput {
  projectPath: string;
  mrIds: string[];
  comment: string;
}

export interface CloseDormantMergeRequestsOutput {
  closed: number[];
  failed: number[];
  error: string | null;
}

export class CloseDormantMergeRequestsUseCase implements UseCase<
  CloseDormantMergeRequestsInput,
  Promise<CloseDormantMergeRequestsOutput>
> {
  constructor(
    private readonly trackingGateway: ReviewRequestTrackingGateway,
    private readonly noteCommentPostGatewayFactory: (
      platform: TrackedMr['platform'],
    ) => NoteCommentPostGateway,
    private readonly reviewRequestCloseGatewayFactory: (
      platform: TrackedMr['platform'],
    ) => ReviewRequestCloseGateway,
  ) {}

  async execute(input: CloseDormantMergeRequestsInput): Promise<CloseDormantMergeRequestsOutput> {
    const closed: number[] = [];
    const failed: number[] = [];

    for (const mrId of input.mrIds) {
      const mergeRequest = this.trackingGateway.getById(input.projectPath, mrId);
      if (!mergeRequest || mergeRequest.state === 'merged' || mergeRequest.state === 'closed') {
        continue;
      }

      const succeeded = await this.closeSingleMergeRequest(
        input.projectPath,
        mergeRequest,
        input.comment,
      );
      if (succeeded) {
        closed.push(mergeRequest.mrNumber);
      } else {
        failed.push(mergeRequest.mrNumber);
      }
    }

    return {
      closed,
      failed,
      error: failed.length > 0 ? DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE : null,
    };
  }

  private async closeSingleMergeRequest(
    projectPath: string,
    mergeRequest: TrackedMr,
    comment: string,
  ): Promise<boolean> {
    try {
      await this.noteCommentPostGatewayFactory(mergeRequest.platform).postComment({
        projectPath: mergeRequest.project,
        mrNumber: mergeRequest.mrNumber,
        body: comment,
      });
      await this.reviewRequestCloseGatewayFactory(mergeRequest.platform).close({
        projectPath: mergeRequest.project,
        mrNumber: mergeRequest.mrNumber,
      });
      this.trackingGateway.update(projectPath, mergeRequest.id, {
        state: 'closed',
        parkedAt: null,
      });
      return true;
    } catch {
      return false;
    }
  }
}
