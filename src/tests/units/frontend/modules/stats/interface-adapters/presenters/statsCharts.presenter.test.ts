import { StatsChartsPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsCharts.presenter.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ReviewRecordBuilder } from '@/tests/builders/frontend/reviewRecord.builder.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';

function present(builder: StatsReportBuilder, developer = 'all', language: Language = 'en') {
  const translator = new DictionaryTranslator(language, [statsTranslations]);
  return new StatsChartsPresenter(translator).present({ report: builder.build(), developer });
}

const reviews = [
  new ReviewRecordBuilder().at('2026-11-03T12:00:00.000Z').assignedBy('alice').graded('A').build(),
  new ReviewRecordBuilder().at('2026-11-02T12:00:00.000Z').assignedBy('bob').graded('D').build(),
];

describe('StatsChartsPresenter', () => {
  it('draws activity, grade trend and reviews per month for a project with reviews', () => {
    const charts = present(new StatsReportBuilder().withReviews(reviews));

    expect(charts).toEqual([
      {
        kind: 'reviewActivity',
        canvasId: 'stats-activity',
        timestamps: ['2026-11-03T12:00:00.000Z', '2026-11-02T12:00:00.000Z'],
        noDataMessage: 'Not enough data',
      },
      {
        kind: 'gradeTrend',
        canvasId: 'stats-score-trend',
        chart: {
          series: [
            { rank: 1, timestamp: '2026-11-02T12:00:00.000Z', type: 'review' },
            { rank: 4, timestamp: '2026-11-03T12:00:00.000Z', type: 'review' },
          ],
          targetGrade: 'B',
          noDataMessage: 'Not enough data',
        },
      },
      {
        kind: 'reviewsPerMonth',
        canvasId: 'stats-reviews-per-month',
        months: [
          { month: '2026-10', count: 2 },
          { month: '2026-11', count: 1 },
        ],
        noDataMessage: 'Not enough data',
      },
    ]);
  });

  it('plots only the selected developer in the grade trend, activity stays global', () => {
    const [activity, gradeTrend] = present(
      new StatsReportBuilder().withReviews(reviews),
      'alice',
      'fr',
    );

    expect(activity.kind === 'reviewActivity' && activity.timestamps).toHaveLength(2);
    expect(gradeTrend).toMatchObject({
      chart: {
        series: [{ rank: 4, timestamp: '2026-11-03T12:00:00.000Z', type: 'review' }],
        noDataMessage: 'Pas assez de données',
      },
    });
  });

  it('draws no chart for a project without reviews nor monthly volume', () => {
    const noReviews = new StatsReportBuilder()
      .withReviews([])
      .withReviewsPerMonth({ isEmpty: true, months: [] });

    expect(present(noReviews)).toEqual([]);
    expect(present(new StatsReportBuilder().withReviews([]).withReviewsPerMonth(null))).toEqual([]);
  });
});
