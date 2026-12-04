import { StatsChartScenePresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsChartScene.presenter.js';
import { textsOf } from '@/tests/helpers/frontend/canvasSceneQueries.js';

describe('StatsChartScenePresenter', () => {
  const presenter = new StatsChartScenePresenter();

  it('draws each kind of chart at the canvas width', () => {
    const activity = presenter.present({
      chart: {
        kind: 'reviewActivity',
        canvasId: 'stats-activity',
        timestamps: [],
        noDataMessage: 'No activity',
      },
      width: 300,
    });
    const gradeTrend = presenter.present({
      chart: {
        kind: 'gradeTrend',
        canvasId: 'stats-score-trend',
        chart: { series: [], targetGrade: 'B', noDataMessage: 'No trend' },
      },
      width: 400,
    });
    const reviewsPerMonth = presenter.present({
      chart: {
        kind: 'reviewsPerMonth',
        canvasId: 'stats-reviews-per-month',
        months: [],
        noDataMessage: 'No month',
      },
      width: 500,
    });

    expect([activity.width, gradeTrend.width, reviewsPerMonth.width]).toEqual([300, 400, 500]);
    expect([...textsOf(activity), ...textsOf(gradeTrend), ...textsOf(reviewsPerMonth)]).toEqual([
      'No activity',
      'No trend',
      'No month',
    ]);
  });
});
