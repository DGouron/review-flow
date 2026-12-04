import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ApiPreventiveAction =
  | { type: 'snippet'; kind: string; labelKey: string; targetRelativePath: string; snippet: string }
  | { type: 'config-budget'; labelKey: string; suggestedMaxDiffLines: number };

type ApiDefectPattern = {
  id: string;
  category: string;
  titleKey: string;
  occurrences: number;
  sharePercent: number;
  trend: string;
  affectedScopes: string[];
  averageExtraFixRounds: number;
  applied: boolean;
  preventiveAction: ApiPreventiveAction;
};

type ApiKnowledgeSilo = {
  scope: string;
  reviewCount: number;
  busFactor: number;
  primaryReviewer: string;
  primarySharePercent: number;
  suggestedCoReviewer: string | null;
  pairedCoReviewer: string | null;
  hasActivePairing: boolean;
};

type ApiCycleTime = {
  windowDays: number;
  completedCount: number;
  minRequiredCount: number;
  hasEnoughData: boolean;
  slaTargetHours: number;
  totalAverageHours: number;
  exceedsSla: boolean;
  primaryBottleneck: string | null;
  phases: Array<{
    key: string;
    averageHours: number;
    sharePercent: number;
    isPrimaryBottleneck: boolean;
  }>;
};

type ApiContributor = {
  username: string;
  activeDomains: string[];
  reviewsLast7Days: number;
  isOverloaded: boolean;
  primarySiloScope: string | null;
  suggestedCoReviewerScope: string | null;
};

/** `/api/team-intelligence` as the server answers it (`TeamIntelligence` of `statistics-insights`). */
export type TeamIntelligencePayload = {
  projectPath: string;
  generatedAt: string;
  windowDays: number;
  totalReviews: number;
  cycleTime: ApiCycleTime;
  defectPatterns: ApiDefectPattern[];
  knowledgeSilos: ApiKnowledgeSilo[];
  reviewLoad: {
    windowDays: number;
    totalReviews: number;
    teamMedian: number;
    reviewers: Array<{
      username: string;
      reviewsLast7Days: number;
      sharePercent: number;
      isOverloaded: boolean;
    }>;
  };
  contributors: ApiContributor[];
  maxDiffLines: number | null;
};

const SECURITY_PATTERN: ApiDefectPattern = {
  id: 'security',
  category: 'security',
  titleKey: 'teamIntel.pattern.security',
  occurrences: 8,
  sharePercent: 50,
  trend: 'rising',
  affectedScopes: ['checkout'],
  averageExtraFixRounds: 1.5,
  applied: false,
  preventiveAction: {
    type: 'snippet',
    kind: 'checklist',
    labelKey: 'teamIntel.action.checklist',
    targetRelativePath: '.claude/rules/preventive-security-checklist.md',
    snippet: '# Checklist PR\n\n- [ ] Check auth <input>\n',
  },
};

const OVERSIZED_PATTERN: ApiDefectPattern = {
  id: 'oversized-pr',
  category: 'oversized-pr',
  titleKey: 'teamIntel.pattern.oversized-pr',
  occurrences: 4,
  sharePercent: 25,
  trend: 'stable',
  affectedScopes: [],
  averageExtraFixRounds: 2,
  applied: false,
  preventiveAction: {
    type: 'config-budget',
    labelKey: 'teamIntel.action.budget',
    suggestedMaxDiffLines: 600,
  },
};

export class TeamIntelligencePayloadBuilder extends EntityBuilder<
  TeamIntelligencePayload,
  TeamIntelligencePayload
> {
  constructor() {
    super({
      projectPath: '/repos/api',
      generatedAt: '2026-11-30T12:00:00.000Z',
      windowDays: 30,
      totalReviews: 20,
      cycleTime: {
        windowDays: 30,
        completedCount: 10,
        minRequiredCount: 3,
        hasEnoughData: true,
        slaTargetHours: 24,
        totalAverageHours: 41,
        exceedsSla: true,
        primaryBottleneck: 'firstReviewWait',
        phases: [
          { key: 'firstReviewWait', averageHours: 18, sharePercent: 44, isPrimaryBottleneck: true },
          { key: 'fixRounds', averageHours: 14, sharePercent: 34, isPrimaryBottleneck: false },
          {
            key: 'finalApprovalWait',
            averageHours: 9,
            sharePercent: 22,
            isPrimaryBottleneck: false,
          },
        ],
      },
      defectPatterns: [SECURITY_PATTERN],
      knowledgeSilos: [
        {
          scope: 'checkout',
          reviewCount: 10,
          busFactor: 1,
          primaryReviewer: 'claire',
          primarySharePercent: 90,
          suggestedCoReviewer: 'hugo',
          pairedCoReviewer: null,
          hasActivePairing: false,
        },
      ],
      reviewLoad: {
        windowDays: 7,
        totalReviews: 31,
        teamMedian: 6,
        reviewers: [
          { username: 'claire', reviewsLast7Days: 19, sharePercent: 61, isOverloaded: true },
          { username: 'hugo', reviewsLast7Days: 6, sharePercent: 19, isOverloaded: false },
        ],
      },
      contributors: [
        {
          username: 'claire',
          activeDomains: ['checkout'],
          reviewsLast7Days: 19,
          isOverloaded: true,
          primarySiloScope: 'checkout',
          suggestedCoReviewerScope: null,
        },
        {
          username: 'hugo',
          activeDomains: ['checkout'],
          reviewsLast7Days: 6,
          isOverloaded: false,
          primarySiloScope: null,
          suggestedCoReviewerScope: 'checkout',
        },
      ],
      maxDiffLines: 1200,
    });
  }

  withOversizedPattern(): this {
    this.props.defectPatterns = [...this.props.defectPatterns, structuredClone(OVERSIZED_PATTERN)];
    return this;
  }

  withAppliedPatterns(): this {
    this.props.defectPatterns = this.props.defectPatterns.map((pattern) => ({
      ...pattern,
      applied: true,
    }));
    return this;
  }

  withSnippet(snippet: string): this {
    this.props.defectPatterns = this.props.defectPatterns.map((pattern) =>
      pattern.preventiveAction.type === 'snippet'
        ? { ...pattern, preventiveAction: { ...pattern.preventiveAction, snippet } }
        : pattern,
    );
    return this;
  }

  withoutDefectPatterns(): this {
    this.props.defectPatterns = [];
    return this;
  }

  withNotEnoughCycleData(): this {
    this.props.cycleTime = {
      ...this.props.cycleTime,
      completedCount: 2,
      hasEnoughData: false,
      primaryBottleneck: null,
      phases: [],
    };
    return this;
  }

  withActivePairing(coReviewer: string): this {
    this.props.knowledgeSilos = this.props.knowledgeSilos.map((silo) => ({
      ...silo,
      pairedCoReviewer: coReviewer,
      hasActivePairing: true,
    }));
    return this;
  }

  withoutKnowledgeSilos(): this {
    this.props.knowledgeSilos = [];
    return this;
  }

  withoutReviewers(): this {
    this.props.reviewLoad = { ...this.props.reviewLoad, reviewers: [] };
    return this;
  }

  withContributors(contributors: readonly ApiContributor[]): this {
    this.props.contributors = contributors.map((contributor) => ({ ...contributor }));
    return this;
  }

  build(): TeamIntelligencePayload {
    return structuredClone(this.props);
  }
}
