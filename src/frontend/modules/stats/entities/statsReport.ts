import type { TrendReviewEvent } from '@/frontend/shared/charts/gradeTrendChart.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';

export type StatsTrend = 'up' | 'down' | 'stable';

export type StatsPeriod = {
  readonly from: string;
  readonly to: string;
  readonly days: number;
};

/** The server summary of a project (`StatsSummaryPresenter`): figures already formatted where the server formats them. */
export type StatsSummary = {
  readonly totalReviews: number;
  readonly totalTime: string;
  readonly averageTime: string;
  readonly readyRate: string;
  readonly grades: Readonly<Record<QualityGrade, number>>;
  readonly totalBlocking: number;
  readonly totalWarnings: number;
  readonly bugsDetected: number;
  readonly totalAdditions: number;
  readonly totalDeletions: number;
  readonly totalCommits: number;
  readonly averageAdditions: string;
  readonly averageDeletions: string;
  readonly averageCommits: string;
  readonly totalLinesReviewed: number;
  readonly period: StatsPeriod | null;
  readonly trend: { readonly readiness: StatsTrend; readonly blocking: StatsTrend };
};

export type ReviewRecord = TrendReviewEvent & {
  readonly assignedBy: string | null;
};

export type CategoryBar = {
  readonly categoryKey: string;
  readonly count: number;
};

export type BugsByCategory = {
  readonly isEmpty: boolean;
  readonly bars: readonly CategoryBar[];
};

export type KeyInsightCard = {
  readonly key: string;
  readonly variant: string;
  readonly facts: Readonly<Record<string, string | number>>;
};

export type MonthlyVolume = {
  readonly month: string;
  readonly count: number;
};

export type ReviewsPerMonth = {
  readonly isEmpty: boolean;
  readonly months: readonly MonthlyVolume[];
};

export type StatsReport = {
  readonly summary: StatsSummary;
  readonly reviews: readonly ReviewRecord[];
  readonly bugsByCategory: BugsByCategory;
  readonly keyInsights: readonly KeyInsightCard[];
  readonly reviewsPerMonth: ReviewsPerMonth | null;
};

export type StatsReportReading =
  | { readonly kind: 'noProject' }
  | { readonly kind: 'noData' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'loaded'; readonly report: StatsReport };
