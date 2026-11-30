import type { TeamIntelligenceStateGateway } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.js';
import type { TeamIntelligenceState } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export interface ToggleCoReviewerPairingInput {
  projectPath: string;
  scope: string;
  coReviewer: string | null;
}

export type ToggleCoReviewerPairingResult =
  | { ok: true; state: TeamIntelligenceState }
  | { ok: false; reason: string };

export interface ToggleCoReviewerPairingDependencies {
  stateGateway: TeamIntelligenceStateGateway;
  now?: () => Date;
}

export class ToggleCoReviewerPairingUseCase implements UseCase<
  ToggleCoReviewerPairingInput,
  ToggleCoReviewerPairingResult
> {
  private readonly now: () => Date;

  constructor(private readonly deps: ToggleCoReviewerPairingDependencies) {
    this.now = deps.now ?? (() => new Date());
  }

  execute(input: ToggleCoReviewerPairingInput): ToggleCoReviewerPairingResult {
    const scope = input.scope.trim().toLowerCase();
    if (scope.length === 0) {
      return { ok: false, reason: 'Scope requis' };
    }

    const current = this.deps.stateGateway.load(input.projectPath);
    const nextPairings: Record<string, string> = { ...current.coReviewerPairings };

    if (input.coReviewer === null) {
      delete nextPairings[scope];
    } else {
      const normalizedCoReviewer = input.coReviewer.trim().replace(/^@/, '');
      if (normalizedCoReviewer.length === 0) {
        return { ok: false, reason: 'Co-reviewer requis' };
      }
      nextPairings[scope] = normalizedCoReviewer;
    }

    const nextState: TeamIntelligenceState = {
      coReviewerPairings: nextPairings,
      appliedPatternIds: [...current.appliedPatternIds],
      updatedAt: this.now().toISOString(),
    };
    this.deps.stateGateway.save(input.projectPath, nextState);
    return { ok: true, state: nextState };
  }
}
