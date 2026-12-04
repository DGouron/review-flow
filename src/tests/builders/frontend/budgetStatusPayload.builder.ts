import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type BudgetStatusPayload = {
  limitUsdFormatted: string;
  consumedUsdFormatted: string;
  remainingUsdFormatted: string;
  percentUsedFormatted: string;
  gaugeWidthPercent: number;
  exceeded: boolean;
  periodStart: string;
};

/** The body of `/api/budget/status` and the `data` of `budget-status` (`BudgetStatusPresenter`). */
export class BudgetStatusPayloadBuilder extends EntityBuilder<
  BudgetStatusPayload,
  BudgetStatusPayload
> {
  constructor() {
    super({
      limitUsdFormatted: '$200.00',
      consumedUsdFormatted: '$12.00',
      remainingUsdFormatted: '$188.00',
      percentUsedFormatted: '6.00%',
      gaugeWidthPercent: 6,
      exceeded: false,
      periodStart: '2026-12-01T00:00:00.000Z',
    });
  }

  exceeded(): this {
    this.props.consumedUsdFormatted = '$212.40';
    this.props.remainingUsdFormatted = '$0.00';
    this.props.percentUsedFormatted = '106.20%';
    this.props.gaugeWidthPercent = 100;
    this.props.exceeded = true;
    return this;
  }

  build(): BudgetStatusPayload {
    return structuredClone(this.props);
  }
}
