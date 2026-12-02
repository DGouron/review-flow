import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type Row = { name: string; count: number; costUsd: string; costShare: string };
type ProviderRow = {
  id: string;
  displayName: string;
  count: number;
  totalTokens: number;
  costUsd: string;
  costShare: string;
};

type TokenUsageSummaryPayload = {
  totalCostUsd: string;
  recordCount: number;
  totalTokens: number;
  models: Row[];
  providers: ProviderRow[];
  jobTypes: Array<{ name: 'review' | 'followup'; count: number; costUsd: string }>;
  medianMergeRequestCostUsd: string | null;
  isEmpty: boolean;
};

/** The body of `/api/token-usage/summary` (`TokenUsageSummaryPresenter`): one Anthropic month. */
export class TokenUsageSummaryPayloadBuilder extends EntityBuilder<
  TokenUsageSummaryPayload,
  TokenUsageSummaryPayload
> {
  constructor() {
    super({
      totalCostUsd: '$4.20',
      recordCount: 3,
      totalTokens: 12_345,
      models: [{ name: 'sonnet-4', count: 3, costUsd: '$4.20', costShare: '100%' }],
      providers: [
        {
          id: 'anthropic',
          displayName: 'Anthropic',
          count: 3,
          totalTokens: 12_345,
          costUsd: '$4.20',
          costShare: '100%',
        },
      ],
      jobTypes: [
        { name: 'review', count: 2, costUsd: '$3.00' },
        { name: 'followup', count: 1, costUsd: '$1.20' },
      ],
      medianMergeRequestCostUsd: '$1.40',
      isEmpty: false,
    });
  }

  empty(): this {
    this.props = {
      ...this.props,
      totalCostUsd: '$0.00',
      recordCount: 0,
      totalTokens: 0,
      models: [],
      providers: [],
      medianMergeRequestCostUsd: null,
      isEmpty: true,
    };
    return this;
  }

  withoutProvidersNorMedian(): this {
    this.props.providers = [];
    this.props.medianMergeRequestCostUsd = null;
    return this;
  }

  build(): TokenUsageSummaryPayload {
    return structuredClone(this.props);
  }
}
