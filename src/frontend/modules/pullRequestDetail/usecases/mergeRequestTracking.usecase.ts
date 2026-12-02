import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import { findTrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type {
  MergeRequestAction,
  MergeRequestTrackingGateway,
  TrackingActionOutcome,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type SheetRequest = {
  readonly projectPath: string;
  readonly mrId: string;
};

/** Legacy `openMrSheet`: the tracked merge request of the project, `null` when unknown. */
export class OpenMergeRequestSheetUseCase implements UseCase<
  SheetRequest,
  Promise<TrackedMergeRequestSheet | null>
> {
  constructor(private readonly trackingGateway: MergeRequestTrackingGateway) {}

  async execute(request: SheetRequest): Promise<TrackedMergeRequestSheet | null> {
    const tracked = await this.trackingGateway.fetchTrackedMergeRequests(request.projectPath);
    return tracked === null ? null : findTrackedMergeRequest(tracked, request.mrId);
  }
}

export type TokenUsageRequest = {
  readonly project: string | null;
  readonly mrNumber: number | null;
};

/** Legacy `refreshMrSheetTokenUsage`: `null` when the sessions cannot be loaded. */
export class LoadMergeRequestTokenUsageUseCase implements UseCase<
  TokenUsageRequest,
  Promise<MergeRequestTokenUsage | null>
> {
  constructor(private readonly trackingGateway: MergeRequestTrackingGateway) {}

  async execute(request: TokenUsageRequest): Promise<MergeRequestTokenUsage | null> {
    try {
      return await this.trackingGateway.fetchTokenUsage(request.project, request.mrNumber);
    } catch {
      return null;
    }
  }
}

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
