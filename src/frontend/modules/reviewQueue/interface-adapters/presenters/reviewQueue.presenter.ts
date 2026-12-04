import type { ArmedNudge } from '@/frontend/modules/reviewQueue/entities/queueSession.js';
import type { ReviewQueueModel } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import { QUEUE_SORT_ORDERS } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import type { QueueRowPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueRow.presenter.js';
import { isSelectableRow } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueRow.presenter.js';
import type {
  BulkActionViewModel,
  ConcentrationBannerViewModel,
  QueueBulkBarViewModel,
  QueueContextViewModel,
  QueueHeadViewModel,
  QueuePaginationViewModel,
  QueueTableViewModel,
  QueueToolbarViewModel,
  ReviewQueueViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/reviewQueue.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import type { PullRequestPlatform } from '@/frontend/shared/pullRequest/pullRequestRow.js';

export type ReviewQueueScreen = {
  readonly model: ReviewQueueModel;
  readonly cursorId: string | null;
  readonly selectedId: string | null;
  readonly checkedIds: readonly string[];
  readonly armedNudge: ArmedNudge | null;
  readonly isLoading: boolean;
  /** Rows whose brief is loading in the PR detail panel (lot 249). */
  readonly explainingIds: readonly string[];
};

function platformLabelOf(platform: PullRequestPlatform | null): string {
  return platform === 'gitlab' ? 'GitLab' : 'GitHub';
}

/** The `#review-queue` slots (legacy `reviewQueueView.js`). */
export class ReviewQueuePresenter implements Presenter<ReviewQueueScreen, ReviewQueueViewModel> {
  constructor(
    private readonly translator: Translator,
    private readonly rowPresenter: QueueRowPresenter,
  ) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`reviewQueue.${key}`, parameters);
  }

  present(screen: ReviewQueueScreen): ReviewQueueViewModel {
    return {
      ariaLabel: this.text('lanesLabel'),
      head: this.head(screen.model),
      context: this.context(screen.model, screen.armedNudge),
      toolbar: this.toolbar(screen.model),
      banners: this.banners(screen.model),
      table: this.table(screen),
      pagination: this.pagination(screen.model),
      bulkBar: this.bulkBar(screen.model, screen.checkedIds),
    };
  }

  private laneActor(lane: string, days: number): string {
    return this.text(`lane.${lane}.actor`, { days });
  }

  private head(model: ReviewQueueModel): QueueHeadViewModel {
    const days = model.dormantThresholdDays;
    const count = model.laneSlaBreachCount;
    const isActive = model.filters.slaBreachOnly;
    return {
      lanesLabel: this.text('lanesLabel'),
      tabs: model.lanes.map(({ lane, count: laneCount }) => ({
        lane,
        label: this.text(`lane.${lane}`),
        actor: this.laneActor(lane, days),
        count: laneCount,
        isActive: lane === model.filters.activeLane,
      })),
      breachToggle: {
        className: [
          'queue-sla-toggle',
          isActive ? 'is-active' : '',
          count > 0 ? 'has-breaches' : '',
        ]
          .filter(Boolean)
          .join(' '),
        isPressed: isActive,
        ariaLabel: this.text('sla.filterBreach'),
        label: this.text('sla.breachCount', { count }),
      },
    };
  }

  private context(model: ReviewQueueModel, armedNudge: ArmedNudge | null): QueueContextViewModel {
    const lane = model.filters.activeLane;
    const days = model.dormantThresholdDays;
    const isArmed = armedNudge === 'all';
    return {
      laneName: this.text(`lane.${lane}`),
      laneActor: this.laneActor(lane, days),
      description: this.text(`context.${lane}`, { days }),
      slaTarget: this.text('sla.target', {
        hours: model.reviewSla.targetHours,
        percent: model.reviewSla.warningPercent,
      }),
      nudgeAll:
        lane === 'dormant' && model.dormantIds.length > 0
          ? {
              isArmed,
              label: isArmed
                ? this.text('action.confirmNudgeAll', { count: model.dormantIds.length })
                : this.text('action.nudgeAll'),
            }
          : null,
    };
  }

  private toolbar(model: ReviewQueueModel): QueueToolbarViewModel {
    const { filters, authors } = model;
    return {
      searchQuery: filters.searchQuery,
      searchPlaceholder: this.text('search.placeholder'),
      searchLabel: this.text('search.label'),
      authorLabel: this.text('filter.author'),
      authorOptions: [
        {
          value: '',
          label: this.text('filter.everyone', { count: authors.length }),
          isSelected: filters.authorFilter === null,
        },
        ...authors.map((author) => ({
          value: author.username,
          label: `@${author.username} (${author.count})`,
          isSelected: author.username === filters.authorFilter,
        })),
      ],
      sortLabel: this.text('sort.label'),
      sortOptions: QUEUE_SORT_ORDERS.map((order) => ({
        value: order,
        label: this.text(`sort.${order}`),
        isSelected: order === filters.sortBy,
      })),
      density: filters.density,
      densityLabel: this.text(`density.${filters.density}`),
      densityTitle: this.text('density.toggle'),
      syncLabel: this.text('action.syncThreads'),
    };
  }

  private banners(model: ReviewQueueModel): readonly ConcentrationBannerViewModel[] {
    if (model.filters.activeLane !== 'dormant') return [];
    return model.dormantConcentrations.map((entry) => ({
      author: entry.author,
      summary: this.text('concentration.summary', { author: entry.author, count: entry.count }),
      filterLabel: this.text('action.filterAuthor', { author: entry.author }),
      parkLabel: this.text('action.parkAuthor', { count: entry.count }),
      closeLabel: this.text('action.closeOnPlatform', {
        platform: platformLabelOf(entry.platform),
      }),
    }));
  }

  private table(screen: ReviewQueueScreen): QueueTableViewModel {
    const { model } = screen;
    const checked = new Set(screen.checkedIds);
    const selectableOnPage = model.pageRows.filter(isSelectableRow);
    const isEmpty = model.pageRows.length === 0;
    const hasSelectAll =
      !isEmpty && model.filters.activeLane !== 'review' && model.filters.activeLane !== 'pending';
    return {
      density: model.filters.density,
      emptyText: isEmpty ? this.text(screen.isLoading ? 'loading' : 'empty') : null,
      selectAll: hasSelectAll
        ? {
            label: this.text('table.selectAll'),
            isChecked:
              selectableOnPage.length > 0 && selectableOnPage.every((row) => checked.has(row.id)),
          }
        : null,
      headers: {
        grade: this.text('table.grade'),
        pullRequest: this.text('table.pr'),
        threadsSla: this.text('table.threadsSla'),
        slaHours: `${model.reviewSla.targetHours}h`,
        actions: this.text('table.actions'),
      },
      rows: model.pageRows.map((row) =>
        this.rowPresenter.present({
          row,
          isSelected: row.id === screen.selectedId,
          isChecked: checked.has(row.id),
          isCursor: row.id === screen.cursorId,
          isNudgeArmed: screen.armedNudge === row.id,
          isExplaining: screen.explainingIds.includes(row.id),
        }),
      ),
    };
  }

  private pagination(model: ReviewQueueModel): QueuePaginationViewModel {
    return {
      rangeText: this.text('pagination.range', {
        start: model.pageStart,
        end: model.pageEnd,
        total: model.totalRows,
      }),
      pageText: this.text('pagination.page', {
        page: model.filters.page,
        totalPages: model.totalPages,
      }),
      previousLabel: this.text('pagination.prev'),
      nextLabel: this.text('pagination.next'),
      isPreviousDisabled: model.filters.page <= 1,
      isNextDisabled: model.filters.page >= model.totalPages,
      hints: [
        { keys: ['j', 'k'], label: this.text('kbd.move') },
        { keys: ['x'], label: this.text('kbd.select') },
        { keys: ['Enter'], label: this.text('kbd.details') },
        { keys: ['/'], label: this.text('kbd.filter') },
      ],
    };
  }

  private bulkActions(model: ReviewQueueModel): readonly BulkActionViewModel[] {
    const park = this.text('action.park');
    switch (model.filters.activeLane) {
      case 'parked':
        return [
          {
            action: 'bulk-unpark',
            className: 'btn btn-primary',
            label: this.text('action.unpark'),
          },
        ];
      case 'fix':
        return [
          {
            action: 'bulk-followup',
            className: 'btn btn-primary',
            label: this.text('bulk.followup'),
          },
          { action: 'bulk-park', className: 'btn', label: park },
        ];
      case 'dormant':
        return [
          { action: 'bulk-nudge', className: 'btn', label: this.text('bulk.nudge') },
          { action: 'bulk-park', className: 'btn btn-primary', label: park },
          {
            action: 'open-close-selected',
            className: 'btn',
            label: this.text('action.closeOnPlatform', {
              platform: platformLabelOf(model.rows[0]?.platform ?? null),
            }),
          },
        ];
      default:
        return [{ action: 'bulk-park', className: 'btn btn-primary', label: park }];
    }
  }

  private bulkBar(
    model: ReviewQueueModel,
    checkedIds: readonly string[],
  ): QueueBulkBarViewModel | null {
    const laneIds = new Set(model.rows.map((row) => row.id));
    const checkedInLane = checkedIds.filter((rowId) => laneIds.has(rowId));
    if (checkedInLane.length === 0) return null;
    return {
      countText:
        checkedInLane.length === 1
          ? this.text('bulk.selectedOne')
          : this.text('bulk.selectedMany', { count: checkedInLane.length }),
      actions: this.bulkActions(model),
      clearLabel: this.text('action.clearSelection'),
    };
  }
}
