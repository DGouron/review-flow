import type { BudgetExceeded, BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';

export interface TokenUsageGateway {
  /** Rejects when the server cannot be reached or refuses. */
  fetchSummary(projectPath: string, since: string): Promise<TokenUsageSummary>;
}

export type BudgetLimitAnswer =
  | { readonly saved: true }
  | { readonly saved: false; readonly error: string | null };

/** Each method rejects when the server cannot be reached or answers unreadably. */
export interface BudgetGateway {
  fetchLimit(): Promise<number>;
  fetchStatus(): Promise<BudgetStatus>;
  saveLimit(limitUsd: number): Promise<BudgetLimitAnswer>;
}

export interface BudgetEventsGateway {
  onStatus(listener: (status: BudgetStatus) => void): () => void;
  onExceeded(listener: (exceeded: BudgetExceeded) => void): () => void;
}
