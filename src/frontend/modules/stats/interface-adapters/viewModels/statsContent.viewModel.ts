export const STATS_CANVAS_IDS = {
  reviewActivity: 'stats-activity',
  gradeTrend: 'stats-score-trend',
  reviewsPerMonth: 'stats-reviews-per-month',
} as const;

export type StatsTrendBadgeViewModel = {
  readonly tone: 'is-good' | 'is-bad';
  readonly icon: 'trending-up' | 'trending-down';
  readonly label: string;
};

export type StatsKpiViewModel = {
  readonly modifier: string;
  readonly label: string;
  readonly value: string;
  readonly meta: string;
  readonly trend: StatsTrendBadgeViewModel | null;
};

export type StatsGradeBarViewModel = {
  readonly grade: string;
  readonly widthPercent: number;
  readonly count: number;
};

export type StatsCategoryBarViewModel = {
  readonly categoryKey: string;
  readonly label: string;
  readonly widthPercent: number;
  readonly count: number;
};

export type StatsCategoriesViewModel =
  | { readonly kind: 'empty'; readonly message: string }
  | { readonly kind: 'bars'; readonly bars: readonly StatsCategoryBarViewModel[] };

export type StatsDeveloperChipViewModel = {
  readonly value: string;
  readonly label: string;
  readonly cssClass: 'stats-chip' | 'stats-chip is-active';
  readonly pressed: 'true' | 'false';
};

export type StatsVolumeRowViewModel = {
  readonly modifier: string;
  readonly label: string;
  readonly value: string;
  readonly average: string;
};

export type StatsVolumeViewModel = {
  readonly rows: readonly StatsVolumeRowViewModel[];
  readonly additionsPercent: number;
  readonly deletionsPercent: number;
};

export type StatsInsightViewModel = {
  readonly title: string;
  readonly body: string;
};

export type StatsInsightsViewModel =
  | { readonly kind: 'empty'; readonly message: string }
  | { readonly kind: 'cards'; readonly cards: readonly StatsInsightViewModel[] };

export type StatsReportViewModel = {
  readonly kind: 'report';
  readonly title: string;
  readonly period: string | null;
  readonly kpis: readonly StatsKpiViewModel[];
  readonly reviewActivityTitle: string;
  readonly reviewActivityMeta: string;
  readonly gradeDistributionTitle: string;
  readonly gradeScale: string;
  readonly gradeBars: readonly StatsGradeBarViewModel[];
  readonly gradeTrendTitle: string;
  readonly developerFilterLabel: string;
  readonly allDevelopersChip: StatsDeveloperChipViewModel;
  readonly developerChips: readonly StatsDeveloperChipViewModel[];
  readonly bugsByCategoryTitle: string;
  readonly categories: StatsCategoriesViewModel;
  readonly reviewsPerMonthTitle: string;
  readonly volumeTitle: string;
  readonly volume: StatsVolumeViewModel;
  readonly keyInsightsTitle: string;
  readonly insights: StatsInsightsViewModel;
};

export type StatsContentViewModel =
  | { readonly kind: 'message'; readonly text: string }
  | StatsReportViewModel;
