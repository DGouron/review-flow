import type {
  MergeRequestTracking,
  PendingReview,
  SizeBlock,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { EMPTY_TRACKING } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  MergeRequestTrackingGateway,
  PendingReviewsGateway,
  ProjectRemotesGateway,
  SizeBlocksGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/**
 * The tracked merge requests of a project; without a project nothing is tracked.
 * `null` keeps the previous data (refused answer or unreachable server, like legacy).
 */
export class LoadTrackingUseCase implements UseCase<
  string | null,
  Promise<MergeRequestTracking | null>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(projectPath: string | null): Promise<MergeRequestTracking | null> {
    if (projectPath === null) return EMPTY_TRACKING;
    try {
      return await this.gateway.fetchTracking(projectPath);
    } catch {
      return null;
    }
  }
}

/** `null` keeps the previous list. */
export class LoadPendingReviewsUseCase implements UseCase<
  void,
  Promise<readonly PendingReview[] | null>
> {
  constructor(private readonly gateway: PendingReviewsGateway) {}

  async execute(): Promise<readonly PendingReview[] | null> {
    try {
      return await this.gateway.fetchPendingReviews();
    } catch {
      return null;
    }
  }
}

/** `null` keeps the previous list. */
export class LoadSizeBlocksUseCase implements UseCase<void, Promise<readonly SizeBlock[] | null>> {
  constructor(private readonly gateway: SizeBlocksGateway) {}

  async execute(): Promise<readonly SizeBlock[] | null> {
    try {
      return await this.gateway.fetchSizeBlocks();
    } catch {
      return null;
    }
  }
}

/** The git remote of the project, to recognise its jobs and pending reviews; `null` when unknown. */
export class LoadProjectRemoteUseCase implements UseCase<string, Promise<string | null>> {
  constructor(private readonly gateway: ProjectRemotesGateway) {}

  async execute(projectPath: string): Promise<string | null> {
    try {
      return await this.gateway.remoteUrlOf(projectPath);
    } catch {
      return null;
    }
  }
}
