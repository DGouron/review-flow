import {
  getAiProviderDescriptor,
  isAiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';
import type { TokenUsageSummary } from '@/modules/token-accounting/usecases/summarizeTokenUsage/summarizeTokenUsage.usecase.js';
import type { Presenter } from '@/shared/foundation/presenter.base.js';

export interface ModelBreakdownItem {
  name: string;
  count: number;
  costUsd: string;
  costShare: string;
}

export interface ProviderBreakdownItem {
  id: string;
  displayName: string;
  count: number;
  totalTokens: number;
  costUsd: string;
  costShare: string;
}

export interface JobTypeBreakdownItem {
  name: 'review' | 'followup';
  count: number;
  costUsd: string;
}

export interface TokenUsageSummaryViewModel {
  totalCostUsd: string;
  recordCount: number;
  totalTokens: number;
  models: ModelBreakdownItem[];
  providers: ProviderBreakdownItem[];
  jobTypes: JobTypeBreakdownItem[];
  medianMergeRequestCostUsd: string | null;
  isEmpty: boolean;
}

function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatShare(part: number, total: number): string {
  if (total <= 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

export class TokenUsageSummaryPresenter implements Presenter<
  TokenUsageSummary,
  TokenUsageSummaryViewModel
> {
  present(summary: TokenUsageSummary): TokenUsageSummaryViewModel {
    const models: ModelBreakdownItem[] = Object.entries(summary.byModel)
      .map(([name, stats]) => ({
        name,
        count: stats.count,
        costUsd: formatUsd(stats.costUsd),
        costShare: formatShare(stats.costUsd, summary.totalCostUsd),
      }))
      .toSorted((a, b) => {
        const costA = summary.byModel[a.name]?.costUsd ?? 0;
        const costB = summary.byModel[b.name]?.costUsd ?? 0;
        return costB - costA;
      });

    const byProvider = summary.byProvider ?? {};
    const providers: ProviderBreakdownItem[] = Object.entries(byProvider)
      .map(([id, stats]) => ({
        id,
        displayName: isAiProviderId(id) ? getAiProviderDescriptor(id).displayName : id,
        count: stats.count,
        totalTokens: stats.totalTokens,
        costUsd: formatUsd(stats.costUsd),
        costShare: formatShare(stats.costUsd, summary.totalCostUsd),
      }))
      .toSorted((left, right) => {
        const costLeft = byProvider[left.id]?.costUsd ?? 0;
        const costRight = byProvider[right.id]?.costUsd ?? 0;
        return costRight - costLeft || right.totalTokens - left.totalTokens;
      });

    return {
      totalCostUsd: formatUsd(summary.totalCostUsd),
      recordCount: summary.recordCount,
      totalTokens: summary.totalInputTokens + summary.totalOutputTokens,
      models,
      providers,
      jobTypes: (['review', 'followup'] as const).map((name) => ({
        name,
        count: summary.byJobType[name].count,
        costUsd: formatUsd(summary.byJobType[name].costUsd),
      })),
      medianMergeRequestCostUsd:
        summary.medianMergeRequestCostUsd === null
          ? null
          : formatUsd(summary.medianMergeRequestCostUsd),
      isEmpty: summary.recordCount === 0,
    };
  }
}
