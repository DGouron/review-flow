import type { TeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';

export type TeamTab = 'flow' | 'support';

export const DEFAULT_TEAM_TAB: TeamTab = 'flow';

export function parseTeamTab(value: string | undefined): TeamTab {
  return value === 'support' ? 'support' : DEFAULT_TEAM_TAB;
}

/**
 * What `#team-tab-content` shows: `initial` before any project, `loading` until the first answer,
 * `failed` after a failed request, `cleared` on the overview, the board once loaded.
 */
export type TeamContent =
  | { readonly kind: 'initial' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'cleared' }
  | { readonly kind: 'board'; readonly board: TeamBoard; readonly activeTab: TeamTab };

export type TeamNotice =
  | { readonly kind: 'patternApplied' }
  | { readonly kind: 'patternRefused'; readonly reason: string | null }
  | { readonly kind: 'snippetCopied' }
  | { readonly kind: 'actionPlanExported' };
