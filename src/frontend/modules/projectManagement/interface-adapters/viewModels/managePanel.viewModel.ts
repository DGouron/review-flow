export type ManageRowViewModel = {
  readonly name: string;
  readonly localPath: string;
  readonly shortPath: string;
  /** `true` / `false`: the current state, read back by the toggle action. */
  readonly enabled: string;
  readonly toggleClassName: string;
  readonly toggleLabel: string;
  readonly removeLabel: string;
};

export type ManagePanelViewModel = {
  /** `true` / `false`, mirrored on `#manage-panel` and its inner container. */
  readonly open: string;
  readonly rows: readonly ManageRowViewModel[];
  readonly pathPlaceholder: string;
  readonly addLabel: string;
};
