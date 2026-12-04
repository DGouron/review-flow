export type OverviewActiveRowViewModel = {
  readonly jobId: string;
  readonly projectName: string;
  readonly mrHref: string;
  readonly mrLabel: string;
  readonly elapsedLabel: string;
};

export type OverviewSparklineViewModel = {
  readonly viewBox: string;
  readonly points: string;
};

export type OverviewExternalLinkViewModel = {
  readonly href: string;
  readonly label: string;
};

export type OverviewProjectCardViewModel = {
  readonly projectPath: string;
  readonly projectName: string;
  readonly platform: string;
  readonly countLabel: string;
  readonly readyRateLabel: string;
  readonly sparkline: OverviewSparklineViewModel | null;
  readonly externalLink: OverviewExternalLinkViewModel | null;
};

export type OverviewRecentRowViewModel = {
  readonly filename: string;
  readonly projectName: string;
  readonly mrLabel: string;
  readonly title: string;
};

/** `emptyMessage` is set when the panel has no item, and then the list is not rendered. */
export type OverviewPanelViewModel<Item> = {
  readonly title: string;
  readonly items: readonly Item[];
  readonly emptyMessage: string | null;
};

export type OverviewViewModel = {
  readonly active: OverviewPanelViewModel<OverviewActiveRowViewModel>;
  readonly projects: OverviewPanelViewModel<OverviewProjectCardViewModel>;
  readonly recent: OverviewPanelViewModel<OverviewRecentRowViewModel>;
};
