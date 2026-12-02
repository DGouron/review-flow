import type { BudgetConfig } from '@/modules/token-accounting/entities/budget/budgetConfig.schema.js';
import { BUDGET_DEFAULT_USD } from '@/modules/token-accounting/entities/budget/budgetConfig.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class BudgetConfigBuilder extends EntityBuilder<BudgetConfig, BudgetConfig> {
  constructor() {
    super({ limitUsd: BUDGET_DEFAULT_USD });
  }

  withLimitUsd(limitUsd: BudgetConfig['limitUsd']): this {
    this.props.limitUsd = limitUsd;
    return this;
  }

  build(): BudgetConfig {
    return structuredClone(this.props);
  }
}
