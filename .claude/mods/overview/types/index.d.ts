export type OverviewWorkspace = {
  model: string;
  branch: string | null;
  worktree: string | null;
};

/** The SDD files of the spec the session works on, and its status in docs/feature-tracker.md. */
export type SpecTrail = {
  slug: string;
  status: string | null;
  hasPlan: boolean;
  hasReport: boolean;
};

export type GitHubLink = {
  url: string;
  kind: 'issue' | 'pull';
  number: number;
};

declare module 'claude-code' {
  interface PluginState {
    'overview': {
      isActive: boolean;
      workspace: OverviewWorkspace | null;
      ask: string | null;
      skill: string | null;
      spec: SpecTrail | null;
      link: GitHubLink | null;
      isFolded: boolean;
    };
  }
}
