export type MergeRequestTarget = {
  readonly projectPath: string;
  readonly mrId: string;
};

export type MergeRequestBatch = {
  readonly projectPath: string;
  readonly mrIds: readonly string[];
};
