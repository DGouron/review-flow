export type TokenUsageRowViewModel = {
  readonly name: string;
  readonly count: string;
  readonly cost: string;
  /** `null` for the review / follow-up rows, which show no share. */
  readonly share: string | null;
};

export type TokenUsageTileViewModel =
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'empty'; readonly header: string; readonly message: string }
  | {
      readonly kind: 'summary';
      readonly header: string;
      readonly totalCost: string;
      readonly meta: string;
      /** `null` when the server splits no provider. */
      readonly providers: readonly TokenUsageRowViewModel[] | null;
      readonly jobTypes: readonly TokenUsageRowViewModel[];
      readonly median: string | null;
      readonly models: readonly TokenUsageRowViewModel[];
    };

export type BudgetTileViewModel =
  | { readonly kind: 'failed'; readonly message: string }
  | {
      readonly kind: 'status';
      readonly exceededBadge: string | null;
      readonly consumed: string;
      readonly limit: string;
      readonly percent: string;
      readonly gaugeClassName: string;
      readonly gaugeStyle: string;
      readonly remaining: string;
    };

export type BudgetSaveStatusViewModel = {
  readonly text: string;
  readonly className: string;
};

export type EconomicsLabelsViewModel = {
  readonly sheetTitle: string;
  readonly tokenUsageTitle: string;
  readonly monthlyBudgetTitle: string;
  readonly capLabel: string;
  readonly applyLabel: string;
};
