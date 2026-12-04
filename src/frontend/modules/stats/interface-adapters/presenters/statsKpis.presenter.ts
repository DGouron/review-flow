import type { StatsSummary, StatsTrend } from '@/frontend/modules/stats/entities/statsReport.js';
import type {
  StatsKpiViewModel,
  StatsTrendBadgeViewModel,
} from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { formatStatNumber } from '@/frontend/shared/format/statNumber.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

type TrendDirection = 'up' | 'down';

/** The five headline figures: volume first, then quality with its trend badges. */
export class StatsKpisPresenter implements Presenter<StatsSummary, StatsKpiViewModel[]> {
  constructor(private readonly translator: Translator) {}

  present(summary: StatsSummary): StatsKpiViewModel[] {
    return [...this.volumeKpis(summary), ...this.qualityKpis(summary)];
  }

  private volumeKpis(summary: StatsSummary): StatsKpiViewModel[] {
    const added = formatStatNumber(summary.totalAdditions);
    const deleted = formatStatNumber(summary.totalDeletions);
    return [
      {
        modifier: 'reviews',
        label: this.translator.translate('stats.kpi.prsReviewed'),
        value: formatStatNumber(summary.totalReviews),
        meta: this.translator.translate('stats.kpiMeta.commits', {
          count: formatStatNumber(summary.totalCommits),
        }),
        trend: null,
      },
      {
        modifier: 'lines',
        label: this.translator.translate('stats.kpi.linesReviewed'),
        value: formatStatNumber(summary.totalLinesReviewed),
        meta: `+${added} / −${deleted}`,
        trend: null,
      },
    ];
  }

  private qualityKpis(summary: StatsSummary): StatsKpiViewModel[] {
    return [
      {
        modifier: 'ready',
        label: this.translator.translate('stats.readyRate'),
        value: summary.readyRate,
        meta: this.translator.translate('stats.kpiMeta.gradedAOrB', {
          count: summary.grades.A + summary.grades.B,
        }),
        trend: this.trendBadge(summary.trend.readiness, 'up'),
      },
      {
        modifier: 'bugs',
        label: this.translator.translate('stats.kpi.bugsCaught'),
        value: formatStatNumber(summary.bugsDetected),
        meta: this.translator.translate('stats.kpiMeta.findings', {
          blocking: summary.totalBlocking,
          warnings: summary.totalWarnings,
        }),
        trend: this.trendBadge(summary.trend.blocking, 'down'),
      },
      {
        modifier: 'duration',
        label: this.translator.translate('stats.averageTime'),
        value: summary.averageTime,
        meta: this.translator.translate('stats.kpiMeta.totalTime', { time: summary.totalTime }),
        trend: null,
      },
    ];
  }

  private trendBadge(
    trend: StatsTrend,
    goodDirection: TrendDirection,
  ): StatsTrendBadgeViewModel | null {
    if (trend === 'stable') return null;
    return {
      tone: trend === goodDirection ? 'is-good' : 'is-bad',
      icon: trend === 'up' ? 'trending-up' : 'trending-down',
      label: this.translator.translate(`stats.trend.${trend}`),
    };
  }
}
