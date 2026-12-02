import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** A project month as the economics module reads it: three Anthropic sessions. */
export class TokenUsageSummaryBuilder extends EntityBuilder<
  Mutable<TokenUsageSummary>,
  TokenUsageSummary
> {
  constructor() {
    super({
      isEmpty: false,
      totalCostUsd: '$4.20',
      recordCount: 3,
      totalTokens: 1_500_000,
      providers: [
        { displayName: 'Anthropic', totalTokens: 1_500_000, costUsd: '$4.20', costShare: '100%' },
      ],
      jobTypes: [
        { name: 'review', count: 2, costUsd: '$3.00' },
        { name: 'followup', count: 1, costUsd: '$1.20' },
      ],
      medianMergeRequestCostUsd: '$1.40',
      models: [{ name: 'sonnet-4', count: 3, costUsd: '$4.20', costShare: '100%' }],
    });
  }

  empty(): this {
    this.props.isEmpty = true;
    this.props.recordCount = 0;
    return this;
  }

  withoutProvidersNorMedian(): this {
    this.props.providers = [];
    this.props.medianMergeRequestCostUsd = null;
    return this;
  }

  build(): TokenUsageSummary {
    return structuredClone(this.props);
  }
}
