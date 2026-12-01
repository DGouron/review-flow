import type { DormantThresholdDays } from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import {
  type ProjectSlaSummary,
  type ReviewSlaConfig,
  summarizeProjectSla,
} from '@/modules/tracking/entities/tracking/reviewSla.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export interface GetProjectSlaSummaryInput {
  projectPath: string;
}

export interface GetProjectSlaSummaryDependencies {
  reviewRequestTrackingGateway: ReviewRequestTrackingGateway;
  getReviewSla: (projectPath: string) => ReviewSlaConfig;
  getDormantThresholdDays: (projectPath: string) => DormantThresholdDays;
  now?: () => Date;
}

export class GetProjectSlaSummaryUseCase implements UseCase<
  GetProjectSlaSummaryInput,
  ProjectSlaSummary
> {
  private readonly now: () => Date;

  constructor(private readonly dependencies: GetProjectSlaSummaryDependencies) {
    this.now = dependencies.now ?? (() => new Date());
  }

  execute(input: GetProjectSlaSummaryInput): ProjectSlaSummary {
    const activeMrs = this.dependencies.reviewRequestTrackingGateway.getActiveMrs(
      input.projectPath,
    );
    const sla = this.dependencies.getReviewSla(input.projectPath);
    const dormantThresholdDays = this.dependencies.getDormantThresholdDays(input.projectPath);

    return summarizeProjectSla({
      mrs: activeMrs,
      nowMs: this.now().getTime(),
      sla,
      dormantThresholdDays,
    });
  }
}
