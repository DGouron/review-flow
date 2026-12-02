export type TokenUsageTotals = {
  readonly durationMinutes: number | null;
  readonly cacheReadTokens: number;
  readonly costUsd: string;
};

export type TokenUsageSession = TokenUsageTotals & {
  readonly jobType: 'review' | 'followup';
  readonly role: string | null;
  readonly model: string;
};

/** `/api/token-usage/merge-request` (server `MergeRequestTokenUsagePresenter`): one row per Claude session. */
export type MergeRequestTokenUsage = {
  readonly isEmpty: boolean;
  readonly showsRoles: boolean;
  readonly sessions: readonly TokenUsageSession[];
  readonly total: TokenUsageTotals;
  readonly cacheReadSharePercent: number | null;
  readonly costVsProjectMedian: number | null;
};
