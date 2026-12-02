import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import {
  findTrackedMergeRequest,
  targetGradeOf,
} from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type {
  ActiveProject,
  MergeRequestAction,
  MergeRequestTrackingGateway,
  TrackingActionOutcome,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';

/** The sheet to show and the grade it is measured against. */
export type OpenedSheet = {
  readonly sheet: TrackedMergeRequestSheet;
  readonly targetGrade: QualityGrade;
};

/**
 * Legacy `openMrSheet`: the tracked merge request of the active project, `null` when unknown.
 * Latest request wins: an answer is dropped once another opening was asked, the pending one was
 * cancelled (a sheet closed or replaced), or another project was chosen meanwhile.
 */
export class OpenMergeRequestSheetUseCase implements UseCase<string, Promise<OpenedSheet | null>> {
  private latestRequest = 0;

  constructor(
    private readonly trackingGateway: MergeRequestTrackingGateway,
    private readonly activeProject: ActiveProject,
  ) {}

  cancelPending(): void {
    this.latestRequest += 1;
  }

  async execute(mrId: string): Promise<OpenedSheet | null> {
    const projectPath = this.activeProject.path();
    if (projectPath === null) return null;
    this.latestRequest += 1;
    const request = this.latestRequest;
    const tracked = await this.trackingGateway.fetchTrackedMergeRequests(projectPath);
    if (request !== this.latestRequest || this.activeProject.path() !== projectPath) return null;
    const sheet = tracked === null ? null : findTrackedMergeRequest(tracked, mrId);
    if (sheet === null) return null;
    const qualityThreshold = this.activeProject.config()?.qualityThreshold ?? null;
    return { sheet, targetGrade: targetGradeOf(qualityThreshold) };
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
