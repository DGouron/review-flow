import type {
  ContributorProfile,
  CycleTime,
  DefectPattern,
  KnowledgeSilo,
  ReviewerLoad,
  TeamIntelligence,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

const SECURITY_PATTERN: DefectPattern = {
  id: 'security',
  titleKey: 'pattern.security',
  occurrences: 8,
  sharePercent: 50,
  trend: 'rising',
  affectedScopes: ['checkout'],
  averageExtraFixRounds: 1.5,
  applied: false,
  preventiveAction: {
    kind: 'snippet',
    labelKey: 'action.checklist',
    targetRelativePath: '.claude/rules/preventive-security-checklist.md',
    snippet: '# Checklist PR\n\n- [ ] Check auth\n',
  },
};

const OVERSIZED_PATTERN: DefectPattern = {
  id: 'oversized-pr',
  titleKey: 'pattern.oversized-pr',
  occurrences: 4,
  sharePercent: 25,
  trend: 'stable',
  affectedScopes: [],
  averageExtraFixRounds: 2,
  applied: false,
  preventiveAction: {
    kind: 'config-budget',
    labelKey: 'action.budget',
    suggestedMaxDiffLines: 600,
  },
};

const CHECKOUT_SILO: KnowledgeSilo = {
  scope: 'checkout',
  reviewCount: 10,
  busFactor: 1,
  primaryReviewer: 'claire',
  primarySharePercent: 90,
  suggestedCoReviewer: 'hugo',
  pairedCoReviewer: null,
  hasActivePairing: false,
};

const CLAIRE: ContributorProfile = {
  username: 'claire',
  activeDomains: ['checkout'],
  reviewsLast7Days: 19,
  isOverloaded: true,
  primarySiloScope: 'checkout',
  suggestedCoReviewerScope: null,
};

const HUGO: ContributorProfile = {
  username: 'hugo',
  activeDomains: ['checkout'],
  reviewsLast7Days: 6,
  isOverloaded: false,
  primarySiloScope: null,
  suggestedCoReviewerScope: 'checkout',
};

const CYCLE_TIME: CycleTime = {
  hasEnoughData: true,
  slaTargetHours: 24,
  totalAverageHours: 41,
  phases: [
    { key: 'firstReviewWait', averageHours: 18, sharePercent: 44, isPrimaryBottleneck: true },
    { key: 'fixRounds', averageHours: 14, sharePercent: 34, isPrimaryBottleneck: false },
    { key: 'finalApprovalWait', averageHours: 9, sharePercent: 22, isPrimaryBottleneck: false },
  ],
};

/** The team intelligence of the `teamIntelligence` module (what the HTTP gateway returns). */
export class TeamIntelligenceBuilder extends EntityBuilder<
  Mutable<TeamIntelligence>,
  TeamIntelligence
> {
  constructor() {
    super({
      projectPath: '/repos/api',
      cycleTime: CYCLE_TIME,
      defectPatterns: [SECURITY_PATTERN],
      knowledgeSilos: [CHECKOUT_SILO],
      reviewLoad: {
        teamMedian: 6,
        reviewers: [
          { username: 'claire', reviewsLast7Days: 19, isOverloaded: true },
          { username: 'hugo', reviewsLast7Days: 6, isOverloaded: false },
        ],
      },
      contributors: [CLAIRE, HUGO],
    });
  }

  withoutProjectPath(): this {
    this.props.projectPath = null;
    return this;
  }

  withoutCycleTime(): this {
    this.props.cycleTime = null;
    return this;
  }

  withNotEnoughCycleData(): this {
    this.props.cycleTime = { ...CYCLE_TIME, hasEnoughData: false, phases: [] };
    return this;
  }

  withOversizedPattern(): this {
    this.props.defectPatterns = [...this.props.defectPatterns, { ...OVERSIZED_PATTERN }];
    return this;
  }

  withDefectPatterns(patterns: readonly DefectPattern[]): this {
    this.props.defectPatterns = patterns.map((pattern) => ({ ...pattern }));
    return this;
  }

  withAppliedPatterns(): this {
    this.props.defectPatterns = this.props.defectPatterns.map((pattern) => ({
      ...pattern,
      applied: true,
    }));
    return this;
  }

  withoutDefectPatterns(): this {
    this.props.defectPatterns = [];
    return this;
  }

  withKnowledgeSilo(overrides: Partial<KnowledgeSilo>): this {
    this.props.knowledgeSilos = [{ ...CHECKOUT_SILO, ...overrides }];
    return this;
  }

  withoutKnowledgeSilos(): this {
    this.props.knowledgeSilos = [];
    return this;
  }

  withReviewers(reviewers: readonly ReviewerLoad[]): this {
    this.props.reviewLoad = {
      ...this.props.reviewLoad,
      reviewers: reviewers.map((reviewer) => ({ ...reviewer })),
    };
    return this;
  }

  withContributor(overrides: Partial<ContributorProfile>): this {
    this.props.contributors = [{ ...HUGO, ...overrides }];
    return this;
  }

  build(): TeamIntelligence {
    return structuredClone(this.props);
  }
}
