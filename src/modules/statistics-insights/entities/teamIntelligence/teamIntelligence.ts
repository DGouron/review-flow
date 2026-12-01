export const TEAM_INTELLIGENCE_WINDOW_DAYS = 30;
export const MIN_COMPLETED_PRS_FOR_CYCLE_TIME = 3;
export const MIN_SCOPE_REVIEWS_FOR_BUS_FACTOR = 5;
export const BUS_FACTOR_COVERAGE_PERCENT = 80;
export const REVIEW_LOAD_WINDOW_DAYS = 7;
export const OVERLOAD_MEDIAN_MULTIPLIER = 2;
export const OVERLOAD_MIN_REVIEWS = 6;
export const OVERSIZED_PR_SUGGESTED_BUDGET = 600;
export const DEFAULT_SLA_TARGET_HOURS = 24;

export type CycleTimePhaseKey = 'firstReviewWait' | 'fixRounds' | 'finalApprovalWait';

export type CycleTimePhase = {
  key: CycleTimePhaseKey;
  averageHours: number;
  sharePercent: number;
  isPrimaryBottleneck: boolean;
};

export type CycleTimeBreakdown = {
  windowDays: number;
  completedCount: number;
  minRequiredCount: number;
  hasEnoughData: boolean;
  slaTargetHours: number;
  totalAverageHours: number;
  exceedsSla: boolean;
  primaryBottleneck: CycleTimePhaseKey | null;
  phases: CycleTimePhase[];
};

export type DefectPatternTrend = 'rising' | 'stable' | 'falling';

export type SnippetPreventiveActionKind = 'checklist' | 'audit-rule' | 'lint-rule' | 'workshop';

export type SnippetPreventiveAction = {
  type: 'snippet';
  kind: SnippetPreventiveActionKind;
  labelKey: string;
  targetRelativePath: string;
  snippet: string;
};

export type ConfigBudgetPreventiveAction = {
  type: 'config-budget';
  labelKey: string;
  suggestedMaxDiffLines: number;
};

export type PreventiveAction = SnippetPreventiveAction | ConfigBudgetPreventiveAction;

export type DefectPattern = {
  id: string;
  category: string;
  titleKey: string;
  occurrences: number;
  sharePercent: number;
  trend: DefectPatternTrend;
  affectedScopes: string[];
  averageExtraFixRounds: number;
  applied: boolean;
  preventiveAction: PreventiveAction;
};

export type KnowledgeSilo = {
  scope: string;
  reviewCount: number;
  busFactor: number;
  primaryReviewer: string;
  primarySharePercent: number;
  suggestedCoReviewer: string | null;
  pairedCoReviewer: string | null;
  hasActivePairing: boolean;
};

export type ReviewerLoadEntry = {
  username: string;
  reviewsLast7Days: number;
  sharePercent: number;
  isOverloaded: boolean;
};

export type ReviewLoadSummary = {
  windowDays: number;
  totalReviews: number;
  teamMedian: number;
  reviewers: ReviewerLoadEntry[];
};

export type ContributorSupportProfile = {
  username: string;
  activeDomains: string[];
  reviewsLast7Days: number;
  isOverloaded: boolean;
  primarySiloScope: string | null;
  suggestedCoReviewerScope: string | null;
};

export type TeamIntelligence = {
  projectPath: string;
  generatedAt: string;
  windowDays: number;
  totalReviews: number;
  cycleTime: CycleTimeBreakdown;
  defectPatterns: DefectPattern[];
  knowledgeSilos: KnowledgeSilo[];
  reviewLoad: ReviewLoadSummary;
  contributors: ContributorSupportProfile[];
  maxDiffLines: number | null;
};

const CONVENTIONAL_SCOPE_PATTERN = /^[a-zA-Z]+(?:\(([^()\s]+)\))?!?:\s*/;

export function extractScopeFromTitle(title: string): string | null {
  const match = CONVENTIONAL_SCOPE_PATTERN.exec(title.trim());
  const rawScope = match?.[1]?.trim().toLowerCase() ?? '';
  return rawScope.length > 0 ? rawScope : null;
}
