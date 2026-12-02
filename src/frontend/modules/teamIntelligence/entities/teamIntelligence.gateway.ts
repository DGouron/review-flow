import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';

export interface TeamIntelligenceGateway {
  /** Rejects when the server cannot be reached, answers no JSON object, or a malformed entry. */
  fetchTeamIntelligence(projectPath: string): Promise<TeamIntelligence>;
}

/** Legacy `fetchProjectStats`: its answer only fed the developer sheet, unreachable since SPEC-240. */
export interface ProjectStatsGateway {
  reloadProjectStats(projectPath: string): Promise<void>;
}

export type CoReviewerPairing = {
  readonly projectPath: string;
  readonly scope: string;
  /** `null` removes the pairing. */
  readonly coReviewer: string | null;
};

export type PreventiveActionApplication =
  | {
      readonly kind: 'config-budget';
      readonly projectPath: string;
      readonly patternId: string;
      readonly maxDiffLines: number;
    }
  | {
      readonly kind: 'snippet';
      readonly projectPath: string;
      readonly patternId: string;
      readonly targetRelativePath: string;
      readonly content: string;
    };

export type PreventiveActionOutcome =
  | { readonly kind: 'applied' }
  | { readonly kind: 'refused'; readonly reason: string | null };

export interface TeamActionsGateway {
  /** `true` when the server accepted the pairing change. Rejects on network failure. */
  toggleCoReviewer(pairing: CoReviewerPairing): Promise<boolean>;
  /** Rejects on network failure or a non-JSON answer. */
  applyPreventiveAction(application: PreventiveActionApplication): Promise<PreventiveActionOutcome>;
}

export interface BackfillEventsGateway {
  onBackfillComplete(listener: () => void): () => void;
}
