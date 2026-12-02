import { reviewsOfDeveloper } from '@/frontend/modules/stats/entities/developerFilter.js';
import type { StatsReport } from '@/frontend/modules/stats/entities/statsReport.js';
import type { StatsChartViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsChart.viewModel.js';
import { STATS_CANVAS_IDS } from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { gradeTrendSeries } from '@/frontend/shared/charts/gradeTrendChart.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import { DEFAULT_TARGET_GRADE } from '@/frontend/shared/quality/qualityGrade.js';

export type StatsChartsInput = {
  readonly report: StatsReport;
  readonly developer: string;
};

/**
 * The charts the page draws: weekly activity and grade trend (filtered by developer) only when the
 * project has reviews, reviews per month only when the analytics header has some.
 */
export class StatsChartsPresenter implements Presenter<StatsChartsInput, StatsChartViewModel[]> {
  constructor(private readonly translator: Translator) {}

  present({ report, developer }: StatsChartsInput): StatsChartViewModel[] {
    const noDataMessage = this.translator.translate('stats.noChartData');
    const charts: StatsChartViewModel[] = [];
    if (report.reviews.length > 0) {
      charts.push({
        kind: 'reviewActivity',
        canvasId: STATS_CANVAS_IDS.reviewActivity,
        timestamps: report.reviews.map((review) => review.timestamp),
        noDataMessage,
      });
      charts.push({
        kind: 'gradeTrend',
        canvasId: STATS_CANVAS_IDS.gradeTrend,
        chart: {
          series: gradeTrendSeries(reviewsOfDeveloper(report.reviews, developer)),
          targetGrade: DEFAULT_TARGET_GRADE,
          noDataMessage,
        },
      });
    }
    if (report.reviewsPerMonth !== null && !report.reviewsPerMonth.isEmpty) {
      charts.push({
        kind: 'reviewsPerMonth',
        canvasId: STATS_CANVAS_IDS.reviewsPerMonth,
        months: report.reviewsPerMonth.months,
        noDataMessage,
      });
    }
    return charts;
  }
}
