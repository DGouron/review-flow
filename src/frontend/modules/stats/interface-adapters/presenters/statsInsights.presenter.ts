import type { KeyInsightCard } from '@/frontend/modules/stats/entities/statsReport.js';
import type { StatsInsightsViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { formatStatNumber, localeOf } from '@/frontend/shared/format/statNumber.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const RISING_VARIANTS = new Set(['up', 'rose']);

/**
 * Words each key insight in the reader language from the language-neutral key, variant and facts
 * sent by the server.
 */
export class StatsInsightsPresenter implements Presenter<
  readonly KeyInsightCard[],
  StatsInsightsViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(cards: readonly KeyInsightCard[]): StatsInsightsViewModel {
    if (cards.length === 0) {
      return { kind: 'empty', message: this.translator.translate('stats.noKeyInsights') };
    }
    return {
      kind: 'cards',
      cards: cards.map((card) => {
        const parameters = this.parametersOf(card);
        return {
          title: this.translator.translate(`stats.insight.${card.key}.${card.variant}`, parameters),
          body: this.translator.translate(`stats.insight.${card.key}.body`, parameters),
        };
      }),
    };
  }

  private parametersOf(card: KeyInsightCard): Record<string, string> {
    const parameters: Record<string, string> = {};
    for (const [name, value] of Object.entries(card.facts)) {
      parameters[name] = this.formatFact(value);
    }
    if (typeof card.facts.category === 'string') {
      parameters.category = this.translator.translate(`stats.category.${card.facts.category}`);
    }
    if (typeof card.facts.changePercent === 'number') {
      const sign = RISING_VARIANTS.has(card.variant) ? '+' : '−';
      parameters.change = `${sign}${card.facts.changePercent}%`;
    }
    return parameters;
  }

  private formatFact(value: string | number): string {
    if (typeof value !== 'number') return value;
    if (Number.isInteger(value)) return formatStatNumber(value);
    return new Intl.NumberFormat(localeOf(this.translator.language()), {
      maximumFractionDigits: 1,
    }).format(value);
  }
}
