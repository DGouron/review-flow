import type { PreventiveActionFileGateway } from '@/modules/statistics-insights/entities/teamIntelligence/preventiveActionFile.gateway.js';
import type { TeamIntelligenceStateGateway } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.js';
import type { TeamIntelligenceState } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export type ApplyPreventiveActionInput =
  | {
      projectPath: string;
      patternId: string;
      actionType: 'config-budget';
      maxDiffLines: number;
    }
  | {
      projectPath: string;
      patternId: string;
      actionType: 'snippet';
      targetRelativePath: string;
      content: string;
    };

export type ApplyPreventiveActionResult =
  | {
      ok: true;
      patternId: string;
      appliedPath: string | null;
      maxDiffLines: number | null;
      state: TeamIntelligenceState;
    }
  | { ok: false; reason: string };

export interface ApplyPreventiveActionDependencies {
  stateGateway: TeamIntelligenceStateGateway;
  preventiveActionFileGateway: PreventiveActionFileGateway;
  updateProjectMaxDiffLines: (
    projectPath: string,
    maxDiffLines: number,
  ) => { ok: true; maxDiffLines: number } | { ok: false; reason: string };
  now?: () => Date;
}

export class ApplyPreventiveActionUseCase implements UseCase<
  ApplyPreventiveActionInput,
  ApplyPreventiveActionResult
> {
  private readonly now: () => Date;

  constructor(private readonly deps: ApplyPreventiveActionDependencies) {
    this.now = deps.now ?? (() => new Date());
  }

  private recordAppliedPattern(projectPath: string, patternId: string): TeamIntelligenceState {
    const current = this.deps.stateGateway.load(projectPath);
    const appliedPatternIds = current.appliedPatternIds.includes(patternId)
      ? [...current.appliedPatternIds]
      : [...current.appliedPatternIds, patternId];
    const nextState: TeamIntelligenceState = {
      coReviewerPairings: { ...current.coReviewerPairings },
      appliedPatternIds,
      updatedAt: this.now().toISOString(),
    };
    this.deps.stateGateway.save(projectPath, nextState);
    return nextState;
  }

  execute(input: ApplyPreventiveActionInput): ApplyPreventiveActionResult {
    const patternId = input.patternId.trim();
    if (patternId.length === 0) {
      return { ok: false, reason: 'Identifiant du pattern requis' };
    }

    if (input.actionType === 'config-budget') {
      if (!Number.isInteger(input.maxDiffLines) || input.maxDiffLines < 1) {
        return { ok: false, reason: 'Le seuil maxDiffLines doit être un entier positif' };
      }
      const updateResult = this.deps.updateProjectMaxDiffLines(
        input.projectPath,
        input.maxDiffLines,
      );
      if (!updateResult.ok) {
        return { ok: false, reason: updateResult.reason };
      }
      const state = this.recordAppliedPattern(input.projectPath, patternId);
      return {
        ok: true,
        patternId,
        appliedPath: null,
        maxDiffLines: updateResult.maxDiffLines,
        state,
      };
    }

    if (input.content.trim().length === 0) {
      return { ok: false, reason: 'Contenu du snippet requis' };
    }
    const writeResult = this.deps.preventiveActionFileGateway.writeSnippet(
      input.projectPath,
      input.targetRelativePath,
      input.content,
    );
    if (!writeResult.ok) {
      return { ok: false, reason: writeResult.reason };
    }
    const state = this.recordAppliedPattern(input.projectPath, patternId);
    return {
      ok: true,
      patternId,
      appliedPath: writeResult.writtenRelativePath,
      maxDiffLines: null,
      state,
    };
  }
}
