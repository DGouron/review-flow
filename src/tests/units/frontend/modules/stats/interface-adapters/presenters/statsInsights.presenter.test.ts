import { StatsInsightsPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsInsights.presenter.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter(language: Language): StatsInsightsPresenter {
  return new StatsInsightsPresenter(new DictionaryTranslator(language, [statsTranslations]));
}

describe('StatsInsightsPresenter', () => {
  it('groups large figures and keeps one fraction digit in the reader locale', () => {
    const insights = presenter('fr').present([
      {
        key: 'codeVolume',
        variant: 'substantial',
        facts: { lines: 438852, commits: 3095, averageLines: 628, averageCommits: 4.4 },
      },
    ]);

    expect(insights).toEqual({
      kind: 'cards',
      cards: [
        {
          title: 'Volume de code conséquent',
          body: '438 852 lignes sur 3 095 commits (moy. 628 lignes, 4,4 commits/MR)',
        },
      ],
    });
  });

  it('signs the change of a falling or rising trend', () => {
    const insights = presenter('en').present([
      {
        key: 'reviewVolume',
        variant: 'down',
        facts: { recent: 19, previous: 139, changePercent: 86 },
      },
      {
        key: 'reviewTime',
        variant: 'rose',
        facts: { recent: '7m', previous: '5m', changePercent: 40 },
      },
    ]);

    expect(insights).toEqual({
      kind: 'cards',
      cards: [
        {
          title: 'Review volume is down',
          body: '19 reviews in the last 30 days vs 139 in the 30 before (−86%)',
        },
        {
          title: 'Review time rose',
          body: 'avg 7m on the last 5 reviews vs 5m on the 5 before (+40%)',
        },
      ],
    });
  });

  it('translates the dominant category', () => {
    const insights = presenter('fr').present([
      { key: 'dominantCategory', variant: 'top', facts: { category: 'typeSafety', count: 1200 } },
    ]);

    expect(insights).toEqual({
      kind: 'cards',
      cards: [
        {
          title: 'Typage : catégorie la plus fréquente',
          body: '1 200 remarques sur l’ensemble des reviews',
        },
      ],
    });
  });

  it('shows the empty message when no insight qualifies', () => {
    expect(presenter('en').present([])).toEqual({
      kind: 'empty',
      message: 'Aucun insight disponible pour le moment',
    });
  });
});
