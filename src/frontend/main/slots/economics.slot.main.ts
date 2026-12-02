import { composeEconomics } from '@/frontend/modules/economics/economics.composition.js';
import { economicsTranslations } from '@/frontend/modules/economics/economics.translations.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing economics element #${id}`);
  return found;
}

function sliderInput(): HTMLInputElement {
  const found = document.getElementById('budget-slider');
  if (!(found instanceof HTMLInputElement))
    throw new Error('Missing economics element #budget-slider');
  return found;
}

/** Economics sheet (`#economics-sheet`), header budget label and budget realtime messages. */
export const economicsSlot: ViewSlot = {
  translations: [economicsTranslations],
  mount(ports) {
    return composeEconomics({
      httpClient: ports.httpClient,
      realtimeClient: ports.realtimeClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      language: ports.language,
      projectSelection: ports.projectSelection,
      notifier: ports.notifier,
      icons: ports.icons,
    }).mount({
      page: document,
      body: document.body,
      overlay: element('economics-sheet-overlay'),
      sheet: element('economics-sheet'),
      tokenUsage: element('token-usage-content'),
      budgetTile: element('budget-tile'),
      headerBudgetLabel: element('header-budget-label'),
      slider: sliderInput(),
      sliderValue: element('budget-slider-value'),
      applyButton: element('budget-slider-submit'),
      saveStatus: element('budget-slider-status'),
      sheetTitle: element('i18n-section-claude-economics'),
      tokenUsageTitle: element('i18n-economics-token-usage'),
      monthlyBudgetTitle: element('i18n-economics-monthly-budget'),
      capLabel: element('i18n-budget-cap-label'),
    });
  },
};
