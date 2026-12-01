import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export interface UnparkMergeRequestsInput {
  projectPath: string;
  mrIds: string[];
}

export interface UnparkMergeRequestsOutput {
  unparked: string[];
  notFound: string[];
}

export class UnparkMergeRequestsUseCase implements UseCase<
  UnparkMergeRequestsInput,
  UnparkMergeRequestsOutput
> {
  constructor(private readonly trackingGateway: ReviewRequestTrackingGateway) {}

  execute(input: UnparkMergeRequestsInput): UnparkMergeRequestsOutput {
    const unparked: string[] = [];
    const notFound: string[] = [];

    for (const mrId of input.mrIds) {
      const trackedMr = this.trackingGateway.getById(input.projectPath, mrId);
      if (!trackedMr) {
        notFound.push(mrId);
        continue;
      }
      this.trackingGateway.update(input.projectPath, mrId, { parkedAt: null });
      unparked.push(mrId);
    }

    return { unparked, notFound };
  }
}
