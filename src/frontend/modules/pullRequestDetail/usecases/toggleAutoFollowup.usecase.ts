import type {
  MergeRequestAction,
  MergeRequestTrackingGateway,
  TrackingActionOutcome,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type AutoFollowupRequest = MergeRequestAction & { readonly enabled: boolean };

/** Legacy `toggleAutoFollowup`. */
export class ToggleAutoFollowupUseCase implements UseCase<
  AutoFollowupRequest,
  Promise<TrackingActionOutcome>
> {
  constructor(private readonly trackingGateway: MergeRequestTrackingGateway) {}

  async execute(request: AutoFollowupRequest): Promise<TrackingActionOutcome> {
    return this.trackingGateway.setAutoFollowup(
      { mrId: request.mrId, projectPath: request.projectPath },
      request.enabled,
    );
  }
}
