import type {
  ContributorProfile,
  TeamIntelligence,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';

const DORMANT_LANE = 'dormant';
const LANES_WITHOUT_SLA = new Set([DORMANT_LANE, 'parked']);
const DORMANT_COUNT_FLAGGING_A_MEMBER = 10;

export type WaitingWork = {
  readonly fix: number;
  readonly approve: number;
  readonly slaBreach: number;
  readonly dormant: number;
};

export type SupportSuggestion =
  | { readonly kind: 'overload' }
  | { readonly kind: 'silo'; readonly scope: string }
  | { readonly kind: 'sla'; readonly count: number }
  | { readonly kind: 'dormant'; readonly count: number }
  | { readonly kind: 'pairOffer'; readonly scope: string }
  | { readonly kind: 'steady' };

export type TeamMember = ContributorProfile & {
  readonly waiting: WaitingWork;
  readonly supportSuggestion: SupportSuggestion;
  /** Overloaded, or ten dormant pull requests or more. */
  readonly isFlagged: boolean;
};

/** The team intelligence crossed with the review queue rows (legacy `buildTeamViewModel`). */
export type TeamBoard = {
  readonly intelligence: TeamIntelligence;
  readonly members: readonly TeamMember[];
  readonly dormantCount: number;
  readonly slaBreachCount: number;
};

function isSlaBreach(row: ReviewQueueRowSummary): boolean {
  return !LANES_WITHOUT_SLA.has(row.lane) && row.slaState === 'breach';
}

function waitingWorkOf(username: string, rows: readonly ReviewQueueRowSummary[]): WaitingWork {
  const own = rows.filter((row) => row.authorUsername === username);
  const countLane = (lane: string) => own.filter((row) => row.lane === lane).length;
  return {
    fix: countLane('fix'),
    approve: countLane('approve'),
    slaBreach: own.filter(isSlaBreach).length,
    dormant: countLane(DORMANT_LANE),
  };
}

function supportSuggestionOf(profile: ContributorProfile, waiting: WaitingWork): SupportSuggestion {
  if (profile.isOverloaded) return { kind: 'overload' };
  if (profile.primarySiloScope) return { kind: 'silo', scope: profile.primarySiloScope };
  if (waiting.slaBreach > 0) return { kind: 'sla', count: waiting.slaBreach };
  if (waiting.dormant > 0) return { kind: 'dormant', count: waiting.dormant };
  if (profile.suggestedCoReviewerScope) {
    return { kind: 'pairOffer', scope: profile.suggestedCoReviewerScope };
  }
  return { kind: 'steady' };
}

function memberOf(profile: ContributorProfile, rows: readonly ReviewQueueRowSummary[]): TeamMember {
  const waiting = waitingWorkOf(profile.username, rows);
  return {
    ...profile,
    waiting,
    supportSuggestion: supportSuggestionOf(profile, waiting),
    isFlagged: profile.isOverloaded || waiting.dormant >= DORMANT_COUNT_FLAGGING_A_MEMBER,
  };
}

export function createTeamBoard(
  intelligence: TeamIntelligence,
  rows: readonly ReviewQueueRowSummary[],
): TeamBoard {
  return {
    intelligence,
    members: intelligence.contributors.map((profile) => memberOf(profile, rows)),
    dormantCount: rows.filter((row) => row.lane === DORMANT_LANE).length,
    slaBreachCount: rows.filter(isSlaBreach).length,
  };
}
