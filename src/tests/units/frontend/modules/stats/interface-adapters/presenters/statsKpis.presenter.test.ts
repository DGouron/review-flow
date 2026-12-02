import { StatsKpisPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsKpis.presenter.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';

function present(builder: StatsReportBuilder, language: Language = 'en') {
  const translator = new DictionaryTranslator(language, [statsTranslations]);
  return new StatsKpisPresenter(translator).present(builder.build().summary);
}

describe('StatsKpisPresenter', () => {
  it('shows the five headline figures, grouped, with their supporting figure', () => {
    expect(present(new StatsReportBuilder().withTrend('stable', 'stable'))).toEqual([
      {
        modifier: 'reviews',
        label: 'PRs Reviewed',
        value: '1 200',
        meta: '312 commits analysed',
        trend: null,
      },
      {
        modifier: 'lines',
        label: 'Lines reviewed',
        value: '10 500',
        meta: '+8 400 / −2 100',
        trend: null,
      },
      {
        modifier: 'ready',
        label: 'Reviews ready',
        value: '62%',
        meta: '80 graded A or B',
        trend: null,
      },
      {
        modifier: 'bugs',
        label: 'Bugs Caught',
        value: '42',
        meta: '12 blocking · 30 important',
        trend: null,
      },
      {
        modifier: 'duration',
        label: 'Average time',
        value: '7m',
        meta: '12h 30m of review in total',
        trend: null,
      },
    ]);
  });

  it('flags a rising readiness as good news and a blocking "up" as bad news', () => {
    const [, , ready, bugs] = present(new StatsReportBuilder().withTrend('up', 'up'));

    expect(ready.trend).toEqual({
      tone: 'is-good',
      icon: 'trending-up',
      label: 'Rising on the last 5 reviews',
    });
    expect(bugs.trend).toEqual({
      tone: 'is-bad',
      icon: 'trending-up',
      label: 'Rising on the last 5 reviews',
    });
  });

  it('flags a falling readiness as bad news and a blocking "down" as good news, in french', () => {
    const [, , ready, bugs] = present(new StatsReportBuilder().withTrend('down', 'down'), 'fr');

    expect(ready.label).toBe('Reviews prêtes');
    expect(ready.trend).toEqual({
      tone: 'is-bad',
      icon: 'trending-down',
      label: 'En baisse sur les 5 dernières reviews',
    });
    expect(bugs.trend?.tone).toBe('is-good');
    expect(bugs.meta).toBe('12 bloquants · 30 importants');
  });
});
