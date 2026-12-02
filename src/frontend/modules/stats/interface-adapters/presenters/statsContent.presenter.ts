import { ALL_DEVELOPERS, developersOf } from '@/frontend/modules/stats/entities/developerFilter.js';
import type {
  StatsPeriod,
  StatsReport,
  StatsReportReading,
} from '@/frontend/modules/stats/entities/statsReport.js';
import { StatsBreakdownPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsBreakdown.presenter.js';
import { StatsInsightsPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsInsights.presenter.js';
import { StatsKpisPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsKpis.presenter.js';
import type {
  StatsContentViewModel,
  StatsDeveloperChipViewModel,
  StatsReportViewModel,
} from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { formatPeriodDay } from '@/frontend/shared/format/statNumber.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const MESSAGE_KEYS = {
  noProject: 'stats.empty.noProject',
  noData: 'stats.empty.noData',
  failed: 'stats.error.loading',
} as const;

function developerChip(
  value: string,
  label: string,
  isActive: boolean,
): StatsDeveloperChipViewModel {
  return {
    value,
    label,
    cssClass: isActive ? 'stats-chip is-active' : 'stats-chip',
    pressed: isActive ? 'true' : 'false',
  };
}

export class StatsContentPresenter implements Presenter<StatsReportReading, StatsContentViewModel> {
  private readonly kpisPresenter: StatsKpisPresenter;
  private readonly breakdownPresenter: StatsBreakdownPresenter;
  private readonly insightsPresenter: StatsInsightsPresenter;

  constructor(private readonly translator: Translator) {
    this.kpisPresenter = new StatsKpisPresenter(translator);
    this.breakdownPresenter = new StatsBreakdownPresenter(translator);
    this.insightsPresenter = new StatsInsightsPresenter(translator);
  }

  present(reading: StatsReportReading): StatsContentViewModel {
    if (reading.kind === 'loaded') return this.presentReport(reading.report);
    return { kind: 'message', text: this.translator.translate(MESSAGE_KEYS[reading.kind]) };
  }

  private presentReport(report: StatsReport): StatsReportViewModel {
    const translate = (key: string): string => this.translator.translate(key);
    return {
      kind: 'report',
      title: translate('stats.section'),
      period: this.presentPeriod(report.summary.period),
      kpis: this.kpisPresenter.present(report.summary),
      reviewActivityTitle: translate('stats.reviewActivity'),
      reviewActivityMeta: translate('stats.reviewActivityMeta'),
      gradeDistributionTitle: translate('stats.scoreDistribution'),
      gradeScale: translate('stats.gradeScale'),
      gradeTrendTitle: translate('stats.scoreTrend'),
      developerFilterLabel: translate('stats.filterByDev'),
      allDevelopersChip: developerChip(ALL_DEVELOPERS, translate('stats.allDevs'), true),
      developerChips: developersOf(report.reviews).map((developer) =>
        developerChip(developer, developer, false),
      ),
      bugsByCategoryTitle: translate('stats.bugsByCategory'),
      reviewsPerMonthTitle: translate('stats.reviewsPerMonth'),
      volumeTitle: translate('stats.volume'),
      keyInsightsTitle: translate('stats.keyInsights'),
      insights: this.insightsPresenter.present(report.keyInsights),
      ...this.breakdownPresenter.present(report),
    };
  }

  private presentPeriod(period: StatsPeriod | null): string | null {
    if (period === null) return null;
    const language = this.translator.language();
    return this.translator.translate('stats.period', {
      from: formatPeriodDay(period.from, language),
      to: formatPeriodDay(period.to, language),
      days: period.days,
    });
  }
}
