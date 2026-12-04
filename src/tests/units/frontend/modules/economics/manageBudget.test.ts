import { economicsTranslations } from '@/frontend/modules/economics/economics.translations.js';
import type { BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type { BudgetLimitAnswer } from '@/frontend/modules/economics/entities/economics.gateway.js';
import { BudgetPresenter } from '@/frontend/modules/economics/interface-adapters/presenters/budget.presenter.js';
import { ApplyBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/applyBudgetLimit.usecase.js';
import { LoadBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/loadBudgetLimit.usecase.js';
import { LoadBudgetStatusUseCase } from '@/frontend/modules/economics/usecases/loadBudgetStatus.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { BudgetStatusBuilder } from '@/tests/builders/frontend/budgetStatus.builder.js';
import { StubBudgetGateway } from '@/tests/stubs/frontend/economics.stub.js';

function presenter(language: Language = 'en'): BudgetPresenter {
  return new BudgetPresenter(new DictionaryTranslator(language, [economicsTranslations]));
}

async function shownBudget(status: BudgetStatus | Error, language: Language = 'en') {
  const loaded = await new LoadBudgetStatusUseCase(new StubBudgetGateway(status)).execute();
  return presenter(language).present(loaded);
}

async function savedLimit(answer: BudgetLimitAnswer | Error) {
  const gateway = new StubBudgetGateway(new BudgetStatusBuilder().build(), 200, answer);
  const save = await new ApplyBudgetLimitUseCase(gateway).execute(350);
  return { gateway, status: presenter().saveStatus(save) };
}

describe('manage the monthly budget', () => {
  it('shows the consumption, the gauge and the remaining amount', async () => {
    expect(await shownBudget(new BudgetStatusBuilder().build())).toEqual({
      kind: 'status',
      exceededBadge: null,
      consumed: '$12.50',
      limit: '$200.00',
      percent: '6.25%',
      gaugeClassName: 'budget-gauge-fill',
      gaugeStyle: 'width: 6.25%',
      remaining: 'Remaining: $187.50',
    });
  });

  it('flags an exceeded budget', async () => {
    expect(await shownBudget(new BudgetStatusBuilder().exceeded().build())).toMatchObject({
      exceededBadge: 'Budget exceeded',
      gaugeClassName: 'budget-gauge-fill budget-gauge-fill--exceeded',
      gaugeStyle: 'width: 100%',
    });
  });

  it('says the status could not be loaded, in the reader language', async () => {
    expect(await shownBudget(new Error('Failed to fetch'), 'fr')).toEqual({
      kind: 'failed',
      message: 'Erreur de chargement',
    });
  });

  it('writes the header label without cents, unless an amount is missing', () => {
    const header = presenter();

    expect(header.headerLabel(new BudgetStatusBuilder().build())).toBe('$12.50/$200');
    expect(header.headerLabel(new BudgetStatusBuilder().withoutAmounts().build())).toBeNull();
  });

  it('reads the stored limit, or nothing when it cannot be loaded', async () => {
    const status = new BudgetStatusBuilder().build();

    expect(await new LoadBudgetLimitUseCase(new StubBudgetGateway(status, 450)).execute()).toBe(
      450,
    );
    expect(
      await new LoadBudgetLimitUseCase(new StubBudgetGateway(status, new Error('down'))).execute(),
    ).toBeNull();
    expect(presenter().sliderValue('450')).toBe('$450');
  });

  it('says Saved once the server stores the new limit', async () => {
    const { gateway, status } = await savedLimit({ saved: true });

    expect(gateway.savedLimits).toEqual([350]);
    expect(status).toEqual({
      text: 'Saved',
      className: 'budget-slider-status budget-slider-status--ok',
    });
  });

  it('shows the refusal of the server, Failed without message, Network error when unreachable', async () => {
    const refused = await savedLimit({ saved: false, error: 'limitUsd must be a number' });
    const silent = await savedLimit({ saved: false, error: null });
    const unreachable = await savedLimit(new Error('Failed to fetch'));

    expect([refused.status, silent.status, unreachable.status]).toEqual([
      {
        text: 'limitUsd must be a number',
        className: 'budget-slider-status budget-slider-status--error',
      },
      { text: 'Failed', className: 'budget-slider-status budget-slider-status--error' },
      { text: 'Network error', className: 'budget-slider-status budget-slider-status--error' },
    ]);
  });

  it('words the exceeded toast and the sheet labels', () => {
    expect(presenter('en').exceededToast({ mrNumber: 7, limitUsd: 10, consumedUsd: 10.456 })).toBe(
      'Budget dépassé — review !7 bloquée (10.46$ / 10$)',
    );
    expect(presenter('fr').labels()).toEqual({
      sheetTitle: 'Économie & Budget IA',
      tokenUsageTitle: 'Consommation de tokens',
      monthlyBudgetTitle: 'Budget mensuel',
      capLabel: 'Plafond :',
      applyLabel: 'Appliquer',
    });
  });
});
