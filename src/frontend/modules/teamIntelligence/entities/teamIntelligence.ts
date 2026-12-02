export type CycleTimePhase = {
  /** `firstReviewWait`, `fixRounds` or `finalApprovalWait`. */
  readonly key: string;
  readonly averageHours: number;
  readonly sharePercent: number;
  readonly isPrimaryBottleneck: boolean;
};

export type CycleTime = {
  readonly hasEnoughData: boolean;
  readonly slaTargetHours: number;
  readonly totalAverageHours: number;
  readonly phases: readonly CycleTimePhase[];
};

/**
 * Label keys come from the server without their `teamIntel.` namespace
 * (`action.checklist`, `action.budget`, `pattern.security`).
 */
export type PreventiveAction =
  | {
      readonly kind: 'snippet';
      readonly labelKey: string;
      readonly targetRelativePath: string;
      readonly snippet: string;
    }
  | {
      readonly kind: 'config-budget';
      readonly labelKey: string;
      readonly suggestedMaxDiffLines: number;
    };

export type DefectPattern = {
  readonly id: string;
  readonly titleKey: string;
  readonly occurrences: number;
  readonly sharePercent: number;
  /** `rising`, `stable` or `falling`. */
  readonly trend: string;
  readonly affectedScopes: readonly string[];
  readonly averageExtraFixRounds: number;
  readonly applied: boolean;
  readonly preventiveAction: PreventiveAction;
};

export type KnowledgeSilo = {
  readonly scope: string;
  readonly reviewCount: number;
  readonly busFactor: number;
  readonly primaryReviewer: string;
  readonly primarySharePercent: number;
  readonly suggestedCoReviewer: string | null;
  readonly pairedCoReviewer: string | null;
  readonly hasActivePairing: boolean;
};

export type ReviewerLoad = {
  readonly username: string;
  readonly reviewsLast7Days: number;
  readonly isOverloaded: boolean;
};

export type ReviewLoad = {
  readonly teamMedian: number;
  readonly reviewers: readonly ReviewerLoad[];
};

export type ContributorProfile = {
  readonly username: string;
  readonly activeDomains: readonly string[];
  readonly reviewsLast7Days: number;
  readonly isOverloaded: boolean;
  readonly primarySiloScope: string | null;
  readonly suggestedCoReviewerScope: string | null;
};

/** `/api/team-intelligence` as the team view reads it (SPEC-240 blameless team intelligence). */
export type TeamIntelligence = {
  readonly projectPath: string | null;
  /** `null` when the server sent none: read as "not enough data". */
  readonly cycleTime: CycleTime | null;
  readonly defectPatterns: readonly DefectPattern[];
  readonly knowledgeSilos: readonly KnowledgeSilo[];
  readonly reviewLoad: ReviewLoad;
  readonly contributors: readonly ContributorProfile[];
};

export function findDefectPattern(
  intelligence: TeamIntelligence | null,
  patternId: string,
): DefectPattern | null {
  return intelligence?.defectPatterns.find((pattern) => pattern.id === patternId) ?? null;
}

/** The snippet a pattern proposes to write, `null` when it has none to apply or copy. */
export function snippetActionOf(
  pattern: DefectPattern | null,
): { readonly targetRelativePath: string; readonly snippet: string } | null {
  const action = pattern?.preventiveAction;
  if (action?.kind !== 'snippet' || action.snippet === '') return null;
  return { targetRelativePath: action.targetRelativePath, snippet: action.snippet };
}

export function hasCycleTimeBreakdown(cycleTime: CycleTime | null): cycleTime is CycleTime {
  return cycleTime !== null && cycleTime.hasEnoughData;
}

/** A pairing adds the co-reviewer to the people who know the scope. */
export function effectiveBusFactor(silo: KnowledgeSilo): number {
  return silo.hasActivePairing ? silo.busFactor + 1 : silo.busFactor;
}
