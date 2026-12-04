import type { BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** The monthly budget as the economics module reads it: $12 spent of $200. */
export class BudgetStatusBuilder extends EntityBuilder<Mutable<BudgetStatus>, BudgetStatus> {
  constructor() {
    super({
      limitUsdFormatted: '$200.00',
      consumedUsdFormatted: '$12.50',
      remainingUsdFormatted: '$187.50',
      percentUsedFormatted: '6.25%',
      gaugeWidthPercent: 6.25,
      exceeded: false,
    });
  }

  exceeded(): this {
    this.props.exceeded = true;
    this.props.gaugeWidthPercent = 100;
    return this;
  }

  withoutAmounts(): this {
    this.props.consumedUsdFormatted = '';
    return this;
  }

  build(): BudgetStatus {
    return structuredClone(this.props);
  }
}
