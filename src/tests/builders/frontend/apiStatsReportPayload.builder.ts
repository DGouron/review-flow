import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ApiReview = {
  id: string;
  timestamp: string;
  mrNumber: number;
  duration: number;
  score: number | null;
  blocking: number;
  warnings: number;
  suggestions?: number;
  assignedBy?: string;
  verdict?: string | null;
  grade?: string | null;
};

type ApiSummary = {
  totalReviews: number;
  totalTime: string;
  averageTime: string;
  readyRate: string;
  grades: Record<'A' | 'B' | 'C' | 'D' | 'E', number>;
  totalBlocking: number;
  totalWarnings: number;
  bugsDetected: number;
  totalAdditions: number;
  totalDeletions: number;
  totalCommits: number;
  averageAdditions: string;
  averageDeletions: string;
  averageCommits: string;
  totalLinesReviewed: number;
  period: { from: string; to: string; days: number } | null;
  trend: { readiness: string; blocking: string };
};

type ApiStatsReportPayload = {
  stats: { totalReviews: number; reviews: ApiReview[] } | null;
  summary: ApiSummary | null;
  bugsByCategory?: {
    bars: Array<{ categoryKey: string; label: string; count: number }>;
    isEmpty: boolean;
    emptyMessage: string;
  };
  analyticsHeader?: {
    reviewsPerMonth: Array<{ month: string; count: number }>;
    isEmpty: boolean;
    emptyMessage: string;
  };
  keyInsights?: {
    cards: Array<{ key: string; variant: string; facts: Record<string, string | number> }>;
    isEmpty: boolean;
    emptyMessage: string;
  };
};

const TRAILING_MONTHS = [
  '2025-12',
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
];

function apiReview(index: number, assignedBy: string, grade: string): ApiReview {
  return {
    id: `review-${index}`,
    timestamp: `2026-11-${String(2 + index).padStart(2, '0')}T12:00:00.000Z`,
    mrNumber: 100 + index,
    duration: 420000,
    score: 8,
    blocking: 0,
    warnings: 1,
    suggestions: 2,
    assignedBy,
    verdict: grade === 'A' || grade === 'B' ? 'ready' : 'changes',
    grade,
  };
}

/** The `/api/stats?path=` body as `stats.routes.ts` sends it, trimmed to what the dashboard reads. */
export class ApiStatsReportPayloadBuilder extends EntityBuilder<
  ApiStatsReportPayload,
  ApiStatsReportPayload
> {
  constructor() {
    super({
      stats: {
        totalReviews: 3,
        reviews: [apiReview(0, 'alice', 'B'), apiReview(1, 'bob', 'D'), apiReview(2, 'alice', 'A')],
      },
      summary: {
        totalReviews: 1200,
        totalTime: '12h 30m',
        averageTime: '7m',
        readyRate: '62%',
        grades: { A: 30, B: 50, C: 15, D: 5, E: 0 },
        totalBlocking: 12,
        totalWarnings: 30,
        bugsDetected: 42,
        totalAdditions: 8400,
        totalDeletions: 2100,
        totalCommits: 312,
        averageAdditions: '84.0',
        averageDeletions: '21.0',
        averageCommits: '3.1',
        totalLinesReviewed: 10500,
        period: { from: '2024-02-12', to: '2024-06-23', days: 132 },
        trend: { readiness: 'up', blocking: 'stable' },
      },
      bugsByCategory: {
        bars: [
          { categoryKey: 'logic', label: 'Logic', count: 20 },
          { categoryKey: 'security', label: 'Security', count: 5 },
          { categoryKey: 'style', label: 'Style', count: 0 },
        ],
        isEmpty: false,
        emptyMessage: 'Aucune donnée de catégorie disponible',
      },
      analyticsHeader: {
        reviewsPerMonth: TRAILING_MONTHS.map((month, index) => ({ month, count: index % 4 })),
        isEmpty: false,
        emptyMessage: 'Aucune review enregistrée',
      },
      keyInsights: {
        cards: [
          {
            key: 'reviewVolume',
            variant: 'down',
            facts: { recent: 19, previous: 139, changePercent: 86 },
          },
        ],
        isEmpty: false,
        emptyMessage: 'Aucun insight disponible pour le moment',
      },
    });
  }

  withoutSummary(): this {
    this.props.stats = null;
    this.props.summary = null;
    delete this.props.bugsByCategory;
    delete this.props.analyticsHeader;
    delete this.props.keyInsights;
    return this;
  }

  withoutReviews(): this {
    if (this.props.stats) this.props.stats.reviews = [];
    if (this.props.analyticsHeader) {
      this.props.analyticsHeader.isEmpty = true;
      this.props.analyticsHeader.reviewsPerMonth = TRAILING_MONTHS.map((month) => ({
        month,
        count: 0,
      }));
    }
    return this;
  }

  withReviewer(assignedBy: string): this {
    this.props.stats?.reviews.push(apiReview(this.props.stats.reviews.length, assignedBy, 'C'));
    return this;
  }

  withReviews(reviews: ApiReview[]): this {
    if (this.props.stats) this.props.stats.reviews = reviews;
    return this;
  }

  withTotalReviews(totalReviews: number): this {
    if (this.props.summary) this.props.summary.totalReviews = totalReviews;
    return this;
  }

  withTrend(readiness: string, blocking: string): this {
    if (this.props.summary) this.props.summary.trend = { readiness, blocking };
    return this;
  }

  withoutOptionalSections(): this {
    delete this.props.bugsByCategory;
    delete this.props.analyticsHeader;
    delete this.props.keyInsights;
    return this;
  }

  build(): ApiStatsReportPayload {
    return structuredClone(this.props);
  }
}
