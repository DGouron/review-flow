export type TeamIntelligenceState = {
  coReviewerPairings: Record<string, string>;
  appliedPatternIds: string[];
  updatedAt: string;
};

export function createEmptyTeamIntelligenceState(now: Date = new Date()): TeamIntelligenceState {
  return {
    coReviewerPairings: {},
    appliedPatternIds: [],
    updatedAt: now.toISOString(),
  };
}
