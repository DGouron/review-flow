import type {
  CycleTimeBreakdown,
  DefectPattern,
  KnowledgeSilo,
  ReviewLoadSummary,
  TeamIntelligence,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.js';

export class TeamIntelligenceFactory {
  static createCycleTime(overrides: Partial<CycleTimeBreakdown> = {}): CycleTimeBreakdown {
    return {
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
        { key: 'finalApprovalWait', averageHours: 9, sharePercent: 22, isPrimaryBottleneck: false },
      ],
      ...overrides,
    };
  }

  static createDefectPattern(overrides: Partial<DefectPattern> = {}): DefectPattern {
    return {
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
        snippet: '# Checklist PR\n\n- [ ] Check auth\n',
      },
      ...overrides,
    };
  }

  static createKnowledgeSilo(overrides: Partial<KnowledgeSilo> = {}): KnowledgeSilo {
    return {
      scope: 'checkout',
      reviewCount: 10,
      busFactor: 1,
      primaryReviewer: 'claire',
      primarySharePercent: 90,
      suggestedCoReviewer: 'hugo',
      pairedCoReviewer: null,
      hasActivePairing: false,
      ...overrides,
    };
  }

  static createReviewLoad(overrides: Partial<ReviewLoadSummary> = {}): ReviewLoadSummary {
    return {
      windowDays: 7,
      totalReviews: 31,
      teamMedian: 6,
      reviewers: [
        { username: 'claire', reviewsLast7Days: 19, sharePercent: 61, isOverloaded: true },
        { username: 'hugo', reviewsLast7Days: 6, sharePercent: 19, isOverloaded: false },
        { username: 'lea', reviewsLast7Days: 6, sharePercent: 19, isOverloaded: false },
      ],
      ...overrides,
    };
  }

  static create(overrides: Partial<TeamIntelligence> = {}): TeamIntelligence {
    return {
      projectPath: '/repos/acme-app',
      generatedAt: '2026-11-30T12:00:00.000Z',
      windowDays: 30,
      totalReviews: 20,
      cycleTime: this.createCycleTime(),
      defectPatterns: [this.createDefectPattern()],
      knowledgeSilos: [this.createKnowledgeSilo()],
      reviewLoad: this.createReviewLoad(),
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
      ...overrides,
    };
  }
}
