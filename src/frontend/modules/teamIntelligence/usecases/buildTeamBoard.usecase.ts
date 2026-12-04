import type { TeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import { createTeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';

export type TeamBoardSources = {
  readonly intelligence: TeamIntelligence;
  readonly queueRows: readonly ReviewQueueRowSummary[];
};

export class BuildTeamBoardUseCase implements UseCase<TeamBoardSources, TeamBoard> {
  execute(sources: TeamBoardSources): TeamBoard {
    return createTeamBoard(sources.intelligence, sources.queueRows);
  }
}
