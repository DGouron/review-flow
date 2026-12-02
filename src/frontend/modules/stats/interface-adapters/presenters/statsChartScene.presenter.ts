import { ReviewActivityChartPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/reviewActivityChart.presenter.js';
import { ReviewsPerMonthChartPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/reviewsPerMonthChart.presenter.js';
import type { StatsChartViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsChart.viewModel.js';
import type { CanvasScene } from '@/frontend/shared/charts/canvasScene.js';
import { gradeTrendScene } from '@/frontend/shared/charts/gradeTrendChart.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export type SizedStatsChart = {
  readonly chart: StatsChartViewModel;
  readonly width: number;
};

/** The canvas drawing of a chart once its canvas width is known. */
export class StatsChartScenePresenter implements Presenter<SizedStatsChart, CanvasScene> {
  private readonly reviewActivity = new ReviewActivityChartPresenter();
  private readonly reviewsPerMonth = new ReviewsPerMonthChartPresenter();

  present({ chart, width }: SizedStatsChart): CanvasScene {
    switch (chart.kind) {
      case 'reviewActivity':
        return this.reviewActivity.present({
          timestamps: chart.timestamps,
          noDataMessage: chart.noDataMessage,
          width,
        });
      case 'gradeTrend':
        return gradeTrendScene(chart.chart, width);
      case 'reviewsPerMonth':
        return this.reviewsPerMonth.present({
          months: chart.months,
          noDataMessage: chart.noDataMessage,
          width,
        });
    }
  }
}
