import type { StatsGateway } from '@/modules/statistics-insights/entities/stats/stats.gateway.js';
import { computeCycleTimeBreakdown } from '@/modules/statistics-insights/entities/teamIntelligence/cycleTimeBreakdown.js';
import { computeDefectPatterns } from '@/modules/statistics-insights/entities/teamIntelligence/defectPatterns.js';
import {
  buildContributorProfiles,
  computeKnowledgeSilos,
  computeReviewLoad,
} from '@/modules/statistics-insights/entities/teamIntelligence/knowledgeSilos.js';
import {
  TEAM_INTELLIGENCE_WINDOW_DAYS,
  type TeamIntelligence,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.js';
import type { TeamIntelligenceStateGateway } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.js';
import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export interface GetTeamIntelligenceInput {
  projectPath: string;
}

export interface GetTeamIntelligenceDependencies {
  statsGateway: StatsGateway;
  trackingGateway: ReviewRequestTrackingGateway;
  stateGateway: TeamIntelligenceStateGateway;
  getReviewSla: (projectPath: string) => { targetHours: number; warningPercent: number };
  getMaxDiffLines: (projectPath: string) => number | null;
  now?: () => Date;
}

export class GetTeamIntelligenceUseCase implements UseCase<
  GetTeamIntelligenceInput,
  TeamIntelligence
> {
  private readonly now: () => Date;

  constructor(private readonly deps: GetTeamIntelligenceDependencies) {
    this.now = deps.now ?? (() => new Date());
  }

  execute(input: GetTeamIntelligenceInput): TeamIntelligence {
    const now = this.now();
    const projectStats = this.deps.statsGateway.loadProjectStats(input.projectPath);
    const tracking = this.deps.trackingGateway.loadTracking(input.projectPath);
    const state = this.deps.stateGateway.load(input.projectPath);
    const sla = this.deps.getReviewSla(input.projectPath);
    const maxDiffLines = this.deps.getMaxDiffLines(input.projectPath);

    const reviews = projectStats?.reviews ?? [];
    const mrs = tracking?.mrs ?? [];

    const cycleTime = computeCycleTimeBreakdown({
      mrs,
      slaTargetHours: sla.targetHours,
      now,
    });
    const defectPatterns = computeDefectPatterns({
      reviews,
      mrs,
      appliedPatternIds: state.appliedPatternIds,
      currentMaxDiffLines: maxDiffLines,
      now,
    });
    const reviewLoad = computeReviewLoad({ reviews, mrs, now });
    const knowledgeSilos = computeKnowledgeSilos({
      reviews,
      mrs,
      pairings: state.coReviewerPairings,
      reviewLoad,
      now,
    });
    const contributors = buildContributorProfiles({
      reviews,
      mrs,
      reviewLoad,
      silos: knowledgeSilos,
      now,
    });

    return {
      projectPath: input.projectPath,
      generatedAt: now.toISOString(),
      windowDays: TEAM_INTELLIGENCE_WINDOW_DAYS,
      totalReviews: reviews.length,
      cycleTime,
      defectPatterns,
      knowledgeSilos,
      reviewLoad,
      contributors,
      maxDiffLines,
    };
  }
}
