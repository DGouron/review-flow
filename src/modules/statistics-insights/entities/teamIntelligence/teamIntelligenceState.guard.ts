import type { TeamIntelligenceState } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.js';
import { teamIntelligenceStateSchema } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.schema.js';
import { createGuard } from '@/shared/foundation/guard.base.js';

export const teamIntelligenceStateGuard = createGuard<TeamIntelligenceState>(
  teamIntelligenceStateSchema,
  'teamIntelligenceState',
);
