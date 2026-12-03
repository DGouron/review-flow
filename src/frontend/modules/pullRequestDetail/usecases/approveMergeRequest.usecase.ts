import type {
  MergeRequestAction,
  MergeRequestTrackingGateway,
  TrackingActionOutcome,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Legacy `approveMr` (after the reader confirmed). */
export class ApproveMergeRequestUseCase implements UseCase<
  MergeRequestAction,
  Promise<TrackingActionOutcome>
> {
  constructor(private readonly trackingGateway: MergeRequestTrackingGateway) {}

  async execute(action: MergeRequestAction): Promise<TrackingActionOutcome> {
    return this.trackingGateway.approve(action);
  }
}
