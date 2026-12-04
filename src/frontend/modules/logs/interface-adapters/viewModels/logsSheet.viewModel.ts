export type LogLineViewModel = {
  readonly time: string;
  readonly levelClassName: string;
  readonly levelLabel: string;
  readonly message: string;
  /** Pretty-printed JSON, `null` without data. */
  readonly data: string | null;
};

export type LogListViewModel = {
  readonly lines: readonly LogLineViewModel[];
  /** Shown instead of the lines when there is none. */
  readonly emptyLabel: string | null;
};

export type LogsSheetViewModel = {
  readonly title: string;
  /** `null` without error nor warning. */
  readonly alertBadge: string | null;
  readonly clearLabel: string;
  readonly list: LogListViewModel;
};
