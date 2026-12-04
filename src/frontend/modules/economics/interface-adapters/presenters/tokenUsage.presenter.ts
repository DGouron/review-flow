import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import type { TokenUsageTileViewModel } from '@/frontend/modules/economics/interface-adapters/viewModels/economics.viewModel.js';
import { formatTokenCount } from '@/frontend/shared/format/tokenCount.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

/** Legacy `renderTokenUsageTile` (`null`: the summary could not be loaded). */
export class TokenUsagePresenter implements Presenter<
  TokenUsageSummary | null,
  TokenUsageTileViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(summary: TokenUsageSummary | null): TokenUsageTileViewModel {
    const translate = (key: string, parameters = {}): string =>
      this.translator.translate(key, parameters);
    if (summary === null)
      return { kind: 'failed', message: translate('economics.tokenUsageFailed') };
    const header = translate('economics.tokenUsageHeader');
    if (summary.isEmpty) {
      return { kind: 'empty', header, message: translate('economics.tokenUsageEmpty') };
    }
    const tokens = (count: number): string =>
      translate('economics.tokenCount', { count: formatTokenCount(count) });
    return {
      kind: 'summary',
      header,
      totalCost: summary.totalCostUsd,
      meta: `${translate('economics.sessions', { count: summary.recordCount })} · ${tokens(summary.totalTokens)}`,
      providers:
        summary.providers.length === 0
          ? null
          : summary.providers.map((provider) => ({
              name: provider.displayName,
              count: tokens(provider.totalTokens),
              cost: provider.costUsd,
              share: provider.costShare,
            })),
      jobTypes: summary.jobTypes.map((jobType) => ({
        name: translate(`economics.jobType.${jobType.name}`),
        count: String(jobType.count),
        cost: jobType.costUsd,
        share: null,
      })),
      median:
        summary.medianMergeRequestCostUsd === null
          ? null
          : translate('economics.medianMergeRequest', { cost: summary.medianMergeRequestCostUsd }),
      models: summary.models.map((model) => ({
        name: model.name,
        count: String(model.count),
        cost: model.costUsd,
        share: model.costShare,
      })),
    };
  }
}
