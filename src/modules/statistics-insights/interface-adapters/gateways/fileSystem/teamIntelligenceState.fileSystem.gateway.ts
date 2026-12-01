import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { TeamIntelligenceStateGateway } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.js';
import { teamIntelligenceStateGuard } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.guard.js';
import {
  createEmptyTeamIntelligenceState,
  type TeamIntelligenceState,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.js';

const STATE_RELATIVE_PATH = join('.claude', 'reviews', 'team-intelligence.json');

export class FileSystemTeamIntelligenceStateGateway implements TeamIntelligenceStateGateway {
  load(projectPath: string): TeamIntelligenceState {
    const filePath = join(projectPath, STATE_RELATIVE_PATH);
    if (!existsSync(filePath)) {
      return createEmptyTeamIntelligenceState();
    }
    try {
      const raw: unknown = JSON.parse(readFileSync(filePath, 'utf-8'));
      const parsed = teamIntelligenceStateGuard.safeParse(raw);
      return parsed.success ? parsed.data : createEmptyTeamIntelligenceState();
    } catch {
      return createEmptyTeamIntelligenceState();
    }
  }

  save(projectPath: string, state: TeamIntelligenceState): void {
    const filePath = join(projectPath, STATE_RELATIVE_PATH);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf-8');
  }
}
