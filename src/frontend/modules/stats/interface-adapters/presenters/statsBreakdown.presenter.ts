import type {
  BugsByCategory,
  StatsReport,
  StatsSummary,
} from '@/frontend/modules/stats/entities/statsReport.js';
import type {
  StatsCategoriesViewModel,
  StatsGradeBarViewModel,
  StatsVolumeRowViewModel,
  StatsVolumeViewModel,
} from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { formatStatNumber } from '@/frontend/shared/format/statNumber.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import { QUALITY_GRADES } from '@/frontend/shared/quality/qualityGrade.js';

function percentOf(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function perMergeRequest(average: string): string {
  return average && average !== '-' ? `~${average}/MR` : '';
}

export type StatsBreakdownViewModel = {
  readonly gradeBars: readonly StatsGradeBarViewModel[];
  readonly categories: StatsCategoriesViewModel;
  readonly volume: StatsVolumeViewModel;
};

/** Grade and category bars, and the code volume breakdown. */
export class StatsBreakdownPresenter implements Presenter<StatsReport, StatsBreakdownViewModel> {
  constructor(private readonly translator: Translator) {}

  present(report: StatsReport): StatsBreakdownViewModel {
    return {
      gradeBars: this.presentGradeBars(report.summary),
      categories: this.presentCategories(report.bugsByCategory),
      volume: this.presentVolume(report.summary),
    };
  }

  private presentGradeBars(summary: StatsSummary): StatsGradeBarViewModel[] {
    const total = QUALITY_GRADES.reduce((sum, grade) => sum + summary.grades[grade], 0);
    return QUALITY_GRADES.map((grade) => ({
      grade,
      widthPercent: percentOf(summary.grades[grade], total),
      count: summary.grades[grade],
    }));
  }

  private presentCategories(bugsByCategory: BugsByCategory): StatsCategoriesViewModel {
    const bars = bugsByCategory.bars;
    if (bugsByCategory.isEmpty || bars.length === 0) {
      return { kind: 'empty', message: this.translator.translate('stats.noCategoryData') };
    }
    const highest = Math.max(...bars.map((bar) => bar.count));
    return {
      kind: 'bars',
      bars: bars.map((bar) => ({
        categoryKey: bar.categoryKey,
        label: this.translator.translate(`stats.category.${bar.categoryKey}`),
        widthPercent: percentOf(bar.count, highest),
        count: bar.count,
      })),
    };
  }

  private presentVolume(summary: StatsSummary): StatsVolumeViewModel {
    const additions = summary.totalAdditions;
    const deletions = summary.totalDeletions;
    const additionsPercent = percentOf(additions, additions + deletions);
    return {
      rows: this.presentVolumeRows(summary),
      additionsPercent,
      deletionsPercent: additions + deletions > 0 ? 100 - additionsPercent : 0,
    };
  }

  private presentVolumeRows(summary: StatsSummary): StatsVolumeRowViewModel[] {
    const additions = summary.totalAdditions;
    const deletions = summary.totalDeletions;
    return [
      {
        modifier: 'commits',
        label: this.translator.translate('stats.commits'),
        value: formatStatNumber(summary.totalCommits),
        average: perMergeRequest(summary.averageCommits),
      },
      {
        modifier: 'additions',
        label: this.translator.translate('stats.linesAdded'),
        value: `+${formatStatNumber(additions)}`,
        average: perMergeRequest(summary.averageAdditions),
      },
      {
        modifier: 'deletions',
        label: this.translator.translate('stats.linesDeleted'),
        value: `−${formatStatNumber(deletions)}`,
        average: perMergeRequest(summary.averageDeletions),
      },
      {
        modifier: 'net',
        label: this.translator.translate('stats.netLines'),
        value: formatStatNumber(additions - deletions),
        average: '',
      },
    ];
  }
}
