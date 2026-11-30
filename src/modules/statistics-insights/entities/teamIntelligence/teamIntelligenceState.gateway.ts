import type { TeamIntelligenceState } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.js';

export interface TeamIntelligenceStateGateway {
  load(projectPath: string): TeamIntelligenceState;
  save(projectPath: string, state: TeamIntelligenceState): void;
}
