import { StatsContentPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsContent.presenter.js';
import type { StatsContentViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ReviewRecordBuilder } from '@/tests/builders/frontend/reviewRecord.builder.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';

function presenter(language: Language = 'en'): StatsContentPresenter {
  return new StatsContentPresenter(new DictionaryTranslator(language, [statsTranslations]));
}

function presentReport(builder: StatsReportBuilder, language: Language = 'en') {
  const viewModel: StatsContentViewModel = presenter(language).present({
    kind: 'loaded',
    report: builder.build(),
  });
  if (viewModel.kind !== 'report') throw new Error('expected a report view model');
  return viewModel;
}

describe('StatsContentPresenter', () => {
  it.each([
    ['noProject', 'en', 'Load a project to see stats'],
    ['noData', 'en', 'No statistics available'],
    ['failed', 'en', 'Error loading stats'],
    ['noProject', 'fr', 'Charger un projet pour voir les stats'],
    ['noData', 'fr', 'Aucune statistique disponible'],
    ['failed', 'fr', 'Erreur de chargement des stats'],
  ] as const)('words the %s state in %s', (kind, language, text) => {
    expect(presenter(language).present({ kind })).toEqual({ kind: 'message', text });
  });

  it('titles the report and states its period in the reader language', () => {
    const period = { from: '2024-02-12', to: '2024-06-23', days: 132 };

    expect(presentReport(new StatsReportBuilder().withPeriod(period)).period).toBe(
      'Reviews from 12 Feb 2024 to 23 Jun 2024 (132 days)',
    );
    const french = presentReport(new StatsReportBuilder().withPeriod(period), 'fr');
    expect(french.title).toBe('Statistiques du projet');
    expect(french.period).toBe('Reviews du 12 févr. 2024 au 23 juin 2024 (132 jours)');
  });

  it('omits the period when the summary has none', () => {
    expect(presentReport(new StatsReportBuilder().withPeriod(null)).period).toBeNull();
  });

  it('offers an "All" chip, pressed, then one chip per reviewer', () => {
    const report = new StatsReportBuilder().withReviews([
      new ReviewRecordBuilder().assignedBy('zoe').build(),
      new ReviewRecordBuilder().assignedBy('alice').build(),
    ]);

    const viewModel = presentReport(report, 'fr');

    expect(viewModel.developerFilterLabel).toBe('Filtrer par développeur');
    expect(viewModel.allDevelopersChip).toEqual({
      value: 'all',
      label: 'Tous',
      cssClass: 'stats-chip is-active',
      pressed: 'true',
    });
    expect(viewModel.developerChips).toEqual([
      { value: 'alice', label: 'alice', cssClass: 'stats-chip', pressed: 'false' },
      { value: 'zoe', label: 'zoe', cssClass: 'stats-chip', pressed: 'false' },
    ]);
  });

  it('names every card in the reader language', () => {
    const viewModel = presentReport(new StatsReportBuilder(), 'fr');

    expect(viewModel).toMatchObject({
      reviewActivityTitle: 'Activité des reviews',
      reviewActivityMeta: 'Reviews par semaine',
      gradeDistributionTitle: 'Répartition des niveaux',
      gradeScale: 'A meilleure · E pire',
      gradeTrendTitle: 'Évolution des niveaux',
      bugsByCategoryTitle: 'Bugs trouvés par catégorie',
      reviewsPerMonthTitle: 'Reviews par mois',
      volumeTitle: 'Volume',
      keyInsightsTitle: 'Insights clés',
    });
    expect(viewModel.kpis).toHaveLength(5);
    expect(viewModel.gradeBars).toHaveLength(5);
  });
});
