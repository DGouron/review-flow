import type {
  QueueDensity,
  QueueFilters,
  QueueSortOrder,
} from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import type { QueueLane } from '@/frontend/shared/pullRequest/pullRequestRow.js';

/** `all` arms the lane-wide nudge, a row id arms the nudge of that row. */
export type ArmedNudge = 'all' | string;

export type QueueFocusRequest = {
  readonly author: string | null;
  readonly lane: QueueLane | null;
  readonly slaBreachOnly: boolean;
  readonly search: string | null;
};

/**
 * The reader's state of the queue for one page visit (legacy `activeLane`, `authorFilter`,
 * `queueSort`, `slaBreachOnly`, `queueSearch`, `queueDensity`, `queuePage`, `cursorMrId`,
 * `selectedMrId`, `selectedMrIds`, `armedNudge`). Each change states its legacy side effects.
 */
export class QueueSession {
  private filterState: QueueFilters;
  private cursor: string | null = null;
  private selected: string | null = null;
  private readonly checked = new Set<string>();
  private nudge: ArmedNudge | null = null;

  constructor(density: QueueDensity) {
    this.filterState = {
      activeLane: 'approve',
      authorFilter: null,
      sortBy: 'sla-urgency',
      slaBreachOnly: false,
      searchQuery: '',
      density,
      page: 1,
    };
  }

  filters(): QueueFilters {
    return this.filterState;
  }

  cursorId(): string | null {
    return this.cursor;
  }

  selectedId(): string | null {
    return this.selected;
  }

  checkedIds(): readonly string[] {
    return [...this.checked];
  }

  armedNudge(): ArmedNudge | null {
    return this.nudge;
  }

  private update(changes: Partial<QueueFilters>, resetCursor: boolean): void {
    this.filterState = { ...this.filterState, ...changes };
    if (resetCursor) this.cursor = null;
  }

  /** Another project was chosen: selection, cursor, author, search, page, breach filter and checks reset. */
  startProject(): void {
    this.update({ authorFilter: null, searchQuery: '', page: 1, slaBreachOnly: false }, true);
    this.selected = null;
    this.checked.clear();
  }

  /** The overview was chosen: no selection, no checked row. */
  leaveProject(): void {
    this.selected = null;
    this.checked.clear();
  }

  showLane(lane: QueueLane): void {
    this.update({ activeLane: lane, page: 1 }, true);
    this.nudge = null;
  }

  filterAuthor(author: string | null): void {
    this.update({ authorFilter: author, page: 1 }, true);
  }

  search(query: string): void {
    this.update({ searchQuery: query, page: 1 }, true);
  }

  sort(order: QueueSortOrder): void {
    this.update({ sortBy: order, page: 1 }, false);
  }

  toggleDensity(): QueueDensity {
    const density = this.filterState.density === 'compact' ? 'comfortable' : 'compact';
    this.update({ density, page: 1 }, true);
    return density;
  }

  toggleBreachOnly(): void {
    this.update({ slaBreachOnly: !this.filterState.slaBreachOnly }, false);
  }

  previousPage(): void {
    this.update({ page: Math.max(1, this.filterState.page - 1) }, true);
  }

  nextPage(totalPages: number): void {
    this.update({ page: Math.min(totalPages, this.filterState.page + 1) }, true);
  }

  /**
   * Team shortcuts: `null` / `false` leave a filter as it is. Author and lane together show a
   * member queue (legacy `showMemberQueue`: selection cleared, page kept); the other jumps
   * (`filter-member-sla`, `jump-sla-breach`, `jump-dormant-lane`, `jump-scope`) go back to page 1.
   */
  focus(request: QueueFocusRequest): void {
    const isMemberQueue = request.author !== null && request.lane !== null;
    const current = this.filterState;
    this.update(
      {
        authorFilter: request.author ?? current.authorFilter,
        activeLane: request.lane ?? current.activeLane,
        slaBreachOnly: request.slaBreachOnly || current.slaBreachOnly,
        searchQuery: request.search ?? current.searchQuery,
        page: isMemberQueue ? current.page : 1,
      },
      false,
    );
    if (isMemberQueue) this.selected = null;
  }

  /** Keeps the page the model clamped and a cursor on the visible page (first row by default). */
  settle(page: number, pageRowIds: readonly string[]): void {
    this.filterState = { ...this.filterState, page };
    if (this.cursor === null || !pageRowIds.includes(this.cursor)) {
      this.cursor = pageRowIds[0] ?? null;
    }
  }

  moveCursor(rowId: string): void {
    this.cursor = rowId;
  }

  select(rowId: string): void {
    this.selected = rowId;
    this.cursor = rowId;
  }

  deselect(rowId: string): void {
    if (this.selected === rowId) this.selected = null;
  }

  toggleChecked(rowId: string): void {
    if (this.checked.has(rowId)) this.checked.delete(rowId);
    else this.checked.add(rowId);
  }

  setChecked(rowIds: readonly string[], isChecked: boolean): void {
    for (const rowId of rowIds) {
      if (isChecked) this.checked.add(rowId);
      else this.checked.delete(rowId);
    }
  }

  uncheck(rowIds: readonly string[]): void {
    this.setChecked(rowIds, false);
  }

  clearChecked(): void {
    this.checked.clear();
  }

  /** The checked rows among `rowIds` (the active lane), in check order. */
  checkedAmong(rowIds: readonly string[]): readonly string[] {
    const visible = new Set(rowIds);
    return [...this.checked].filter((rowId) => visible.has(rowId));
  }

  armNudge(target: ArmedNudge): void {
    this.nudge = target;
  }

  disarmNudge(): void {
    this.nudge = null;
  }
}
