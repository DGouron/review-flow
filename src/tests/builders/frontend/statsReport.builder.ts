import type {
  BugsByCategory,
  KeyInsightCard,
  ReviewRecord,
  ReviewsPerMonth,
  StatsPeriod,
  StatsReport,
  StatsSummary,
  StatsTrend,
} from '@/frontend/modules/stats/entities/statsReport.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';
import { ReviewRecordBuilder } from '@/tests/builders/frontend/reviewRecord.builder.js';

type StatsReportProps = Omit<Mutable<StatsReport>, 'summary'> & { summary: Mutable<StatsSummary> };

export class StatsReportBuilder extends EntityBuilder<StatsReportProps, StatsReport> {
  constructor() {
    super({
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
        period: null,
        trend: { readiness: 'up', blocking: 'stable' },
      },
      reviews: [new ReviewRecordBuilder().build()],
      bugsByCategory: {
        isEmpty: false,
        bars: [
          { categoryKey: 'logic', count: 20 },
          { categoryKey: 'security', count: 5 },
          { categoryKey: 'style', count: 0 },
        ],
      },
      keyInsights: [
        { key: 'dominantCategory', variant: 'top', facts: { category: 'logic', count: 20 } },
      ],
      reviewsPerMonth: {
        isEmpty: false,
        months: [
          { month: '2026-10', count: 2 },
          { month: '2026-11', count: 1 },
        ],
      },
    });
  }

  withSummary(changes: Partial<StatsSummary>): this {
    this.props.summary = { ...this.props.summary, ...changes };
    return this;
  }

  withPeriod(period: StatsPeriod | null): this {
    this.props.summary.period = period;
    return this;
  }

  withTrend(readiness: StatsTrend, blocking: StatsTrend): this {
    this.props.summary.trend = { readiness, blocking };
    return this;
  }

  withReviews(reviews: ReviewRecord[]): this {
    this.props.reviews = reviews;
    return this;
  }

  withBugsByCategory(bugsByCategory: BugsByCategory): this {
    this.props.bugsByCategory = bugsByCategory;
    return this;
  }

  withKeyInsights(cards: KeyInsightCard[]): this {
    this.props.keyInsights = cards;
    return this;
  }

  withReviewsPerMonth(reviewsPerMonth: ReviewsPerMonth | null): this {
    this.props.reviewsPerMonth = reviewsPerMonth;
    return this;
  }

  build(): StatsReport {
    return structuredClone(this.props);
  }
}
