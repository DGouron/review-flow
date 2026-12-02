export type WorktreeHeaderViewModel = {
  readonly title: string;
  readonly subtitle: string;
  readonly sweepLabel: string;
  readonly sweepClassName: string;
  readonly purgeLabel: string;
  readonly purgeClassName: string;
};

export type WorktreeCounterViewModel = {
  readonly metric: string;
  readonly label: string;
  readonly value: string;
};

export type WorktreeRowViewModel = {
  readonly status: string;
  readonly mergeRequestLabel: string;
  readonly subject: string;
  readonly subjectClassName: string;
  readonly statusClassName: string;
  readonly statusLabel: string;
  readonly size: string;
  readonly writeAge: string;
  readonly path: string;
  readonly shortPath: string;
};

export type WorktreeTableViewModel =
  | { readonly kind: 'empty'; readonly message: string }
  | {
      readonly kind: 'rows';
      readonly headers: readonly string[];
      readonly rows: readonly WorktreeRowViewModel[];
    };

export type WorktreeFactViewModel = {
  readonly label: string;
  readonly value: string;
};

export type SweepStripViewModel = {
  readonly ariaLabel: string;
  readonly facts: readonly WorktreeFactViewModel[];
  readonly healthyLabel: string | null;
};

export type DegradedWorktreeViewModel = {
  readonly headline: string;
  readonly recommendedAction: string;
  readonly cleanupLabel: string;
  readonly cleanupClassName: string;
  readonly platform: string;
  readonly projectPath: string;
  readonly mrNumber: string;
};

export type DegradedSectionViewModel = {
  readonly title: string;
  readonly worktrees: readonly DegradedWorktreeViewModel[];
};

export type PurgeToastViewModel = {
  readonly message: string;
  readonly tone: 'success' | 'error';
};

export type WorktreePoolViewModel =
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'pool';
      readonly header: WorktreeHeaderViewModel;
      readonly counters: readonly WorktreeCounterViewModel[];
      readonly table: WorktreeTableViewModel;
      readonly sweepStrip: SweepStripViewModel;
      readonly degraded: DegradedSectionViewModel | null;
    };
