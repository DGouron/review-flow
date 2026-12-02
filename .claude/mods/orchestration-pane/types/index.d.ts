/** One row of the lots table of an orchestration plan (columns Spec, Lot, Base branch, Wave). */
export type Lot = {
  spec: string;
  name: string;
  baseBranch: string;
  wave: string;
};

export type OrchestrationPlan = {
  /** Absolute path of the plan file in the checkout the session runs in. */
  path: string;
  /** The spec number the plan file is named after, null when its name carries none. */
  spec: string | null;
  title: string;
  lots: Lot[];
};

/** One pull request as `gh pr list --json` gives it. */
export type PullRequest = {
  number: number;
  title: string;
  headRefName: string;
  baseRefName: string;
  state: string;
  mergeable: string;
  isDraft: boolean;
  url: string;
};

/** The last read of `gh`: the pull requests it gave, or why it gave none this time. */
export type PullsReading = {
  pulls: PullRequest[] | null;
  problem: string | null;
  readAt: number | null;
};

declare module 'claude-code' {
  interface PluginState {
    'orchestration-pane': {
      plan: OrchestrationPlan | null;
      pulls: PullsReading;
      isDismissed: boolean;
    };
  }
}
