/** The monthly token usage of a project, as `/api/token-usage/summary` shapes it (amounts formatted). */
export type TokenUsageProvider = {
  readonly displayName: string;
  readonly totalTokens: number;
  readonly costUsd: string;
  readonly costShare: string;
};

export type TokenUsageJobType = {
  readonly name: 'review' | 'followup';
  readonly count: number;
  readonly costUsd: string;
};

export type TokenUsageModel = {
  readonly name: string;
  readonly count: number;
  readonly costUsd: string;
  readonly costShare: string;
};

export type TokenUsageSummary = {
  readonly isEmpty: boolean;
  readonly totalCostUsd: string;
  readonly recordCount: number;
  readonly totalTokens: number;
  readonly providers: readonly TokenUsageProvider[];
  readonly jobTypes: readonly TokenUsageJobType[];
  readonly medianMergeRequestCostUsd: string | null;
  readonly models: readonly TokenUsageModel[];
};

/** The token usage of the economics sheet covers the current month, in UTC like the monthly budget. */
export function startOfMonthUtc(nowMilliseconds: number): string {
  const now = new Date(nowMilliseconds);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}
