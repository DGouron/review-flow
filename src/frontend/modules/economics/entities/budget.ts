/** The monthly budget consumption, as `/api/budget/status` and `budget-status` shape it. */
export type BudgetStatus = {
  readonly limitUsdFormatted: string;
  readonly consumedUsdFormatted: string;
  readonly remainingUsdFormatted: string;
  readonly percentUsedFormatted: string;
  readonly gaugeWidthPercent: number;
  readonly exceeded: boolean;
};

/** A review blocked because the monthly budget is spent (`budget-exceeded`). */
export type BudgetExceeded = {
  readonly mrNumber: number;
  readonly limitUsd: number;
  readonly consumedUsd: number;
};

export type BudgetLimitSave =
  | { readonly kind: 'saved' }
  | { readonly kind: 'refused'; readonly error: string | null }
  | { readonly kind: 'unreachable' };
