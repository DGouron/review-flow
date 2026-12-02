/** A review running somewhere, as `/api/overview` shapes it (`OverviewPresenter`, server side). */
export type OverviewActiveReview = {
  readonly jobId: string;
  readonly projectName: string;
  readonly mrPrefix: string;
  readonly mrNumber: string;
  readonly mrUrl: string;
  readonly elapsedLabel: string;
};

export type OverviewProjectCard = {
  readonly projectName: string;
  readonly projectPath: string;
  readonly platform: string;
  readonly totalReviews: number;
  readonly readyRateLabel: string;
  /** Grade rank of the latest judged reviews, A = 4 down to E = 0. */
  readonly sparklinePoints: readonly number[];
  readonly externalLink: string | null;
};

export type OverviewRecentReview = {
  readonly filename: string;
  readonly projectName: string;
  readonly mrPrefix: string;
  readonly mrNumber: string;
  readonly title: string;
};

export type OverviewSection<Item> = {
  readonly items: readonly Item[];
  readonly emptyMessage: string;
};

export type Overview = {
  readonly activeReviews: OverviewSection<OverviewActiveReview>;
  readonly projectCards: OverviewSection<OverviewProjectCard>;
  readonly recentReviews: OverviewSection<OverviewRecentReview>;
};
