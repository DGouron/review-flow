import type { TeamIntelligenceStateGateway } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.js';
import {
  createEmptyTeamIntelligenceState,
  type TeamIntelligenceState,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.js';

export class InMemoryTeamIntelligenceStateGateway implements TeamIntelligenceStateGateway {
  private readonly storage = new Map<string, TeamIntelligenceState>();

  load(projectPath: string): TeamIntelligenceState {
    const existing = this.storage.get(projectPath);
    if (!existing) return createEmptyTeamIntelligenceState();
    return {
      coReviewerPairings: { ...existing.coReviewerPairings },
      appliedPatternIds: [...existing.appliedPatternIds],
      updatedAt: existing.updatedAt,
    };
  }

  save(projectPath: string, state: TeamIntelligenceState): void {
    this.storage.set(projectPath, {
      coReviewerPairings: { ...state.coReviewerPairings },
      appliedPatternIds: [...state.appliedPatternIds],
      updatedAt: state.updatedAt,
    });
  }
}
