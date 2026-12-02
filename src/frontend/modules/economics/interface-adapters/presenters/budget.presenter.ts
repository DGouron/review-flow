import type {
  BudgetExceeded,
  BudgetLimitSave,
  BudgetStatus,
} from '@/frontend/modules/economics/entities/budget.js';
import type {
  BudgetSaveStatusViewModel,
  BudgetTileViewModel,
  EconomicsLabelsViewModel,
} from '@/frontend/modules/economics/interface-adapters/viewModels/economics.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const SAVE_STATUS_CLASS = 'budget-slider-status';

function withoutCents(amount: string): string {
  return amount.replace(/\.00$/, '');
}

/** Legacy `renderBudgetTile`, the header budget label, the slider texts and the exceeded toast (SPEC-163). */
export class BudgetPresenter implements Presenter<BudgetStatus | null, BudgetTileViewModel> {
  constructor(private readonly translator: Translator) {}

  present(status: BudgetStatus | null): BudgetTileViewModel {
    if (status === null) {
      return { kind: 'failed', message: this.translator.translate('economics.loadingError') };
    }
    return {
      kind: 'status',
      exceededBadge: status.exceeded ? this.translator.translate('economics.budgetExceeded') : null,
      consumed: status.consumedUsdFormatted,
      limit: status.limitUsdFormatted,
      percent: status.percentUsedFormatted,
      gaugeClassName: status.exceeded
        ? 'budget-gauge-fill budget-gauge-fill--exceeded'
        : 'budget-gauge-fill',
      gaugeStyle: `width: ${status.gaugeWidthPercent}%`,
      remaining: this.translator.translate('economics.remaining', {
        amount: status.remainingUsdFormatted,
      }),
    };
  }

  /** `$12/$200`; `null` keeps the header label when the status carries no amount. */
  headerLabel(status: BudgetStatus): string | null {
    if (!status.consumedUsdFormatted || !status.limitUsdFormatted) return null;
    return `${withoutCents(status.consumedUsdFormatted)}/${withoutCents(status.limitUsdFormatted)}`;
  }

  sliderValue(limitUsd: string): string {
    return `$${limitUsd}`;
  }

  saveStatus(save: BudgetLimitSave): BudgetSaveStatusViewModel {
    if (save.kind === 'saved') {
      return {
        text: this.translator.translate('economics.saved'),
        className: `${SAVE_STATUS_CLASS} ${SAVE_STATUS_CLASS}--ok`,
      };
    }
    const text =
      save.kind === 'unreachable'
        ? this.translator.translate('economics.networkError')
        : (save.error ?? this.translator.translate('economics.saveFailed'));
    return { text, className: `${SAVE_STATUS_CLASS} ${SAVE_STATUS_CLASS}--error` };
  }

  exceededToast(exceeded: BudgetExceeded): string {
    return this.translator.translate('economics.exceededToast', {
      mrNumber: exceeded.mrNumber,
      consumed: exceeded.consumedUsd.toFixed(2),
      limit: exceeded.limitUsd,
    });
  }

  labels(): EconomicsLabelsViewModel {
    return {
      sheetTitle: this.translator.translate('economics.sheetTitle'),
      tokenUsageTitle: this.translator.translate('economics.tokenUsageTitle'),
      monthlyBudgetTitle: this.translator.translate('economics.monthlyBudgetTitle'),
      capLabel: this.translator.translate('economics.cap'),
      applyLabel: this.translator.translate('economics.apply'),
    };
  }
}
