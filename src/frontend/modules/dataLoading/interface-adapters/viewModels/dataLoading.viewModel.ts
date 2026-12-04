export type DataLoadingViewModel = {
  readonly isLoading: boolean;
  readonly showsIndicator: boolean;
  readonly isQuietRefresh: boolean;
  readonly refreshingSectionIds: readonly string[];
  readonly label: string;
};
