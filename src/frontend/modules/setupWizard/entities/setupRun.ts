/** `owner`: started by this tab, interactive. `observer`: already active in another tab, read-only. */
export type RunOwnership = 'owner' | 'observer';

export type SetupRun = {
  readonly runId: string;
  readonly ownership: RunOwnership;
};
