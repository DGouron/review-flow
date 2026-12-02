import { ACTIVE_SLA_LANES } from '@/frontend/modules/reviewQueue/entities/queueRows.js';
import type {
  PullRequestPlatform,
  PullRequestRow,
  QueueLane,
} from '@/frontend/shared/pullRequest/pullRequestRow.js';
import { QUEUE_LANES } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ReviewSlaConfig } from '@/frontend/shared/reviewSla/reviewSla.js';
import { compareBySlaUrgency } from '@/frontend/shared/reviewSla/reviewSla.js';

export const QUEUE_SORT_ORDERS = ['sla-urgency', 'oldest', 'newest'] as const;
export type QueueSortOrder = (typeof QUEUE_SORT_ORDERS)[number];

export const QUEUE_DENSITIES = ['compact', 'comfortable'] as const;
export type QueueDensity = (typeof QUEUE_DENSITIES)[number];

export const PAGE_SIZE_BY_DENSITY: Readonly<Record<QueueDensity, number>> = {
  compact: 18,
  comfortable: 11,
};

export const DORMANT_CONCENTRATION_THRESHOLD = 5;

export function parseQueueSortOrder(value: unknown): QueueSortOrder | null {
  return QUEUE_SORT_ORDERS.find((order) => order === value) ?? null;
}

/** Anything but `comfortable` reads as `compact` (legacy `normalizeQueueDensity`). */
export function parseQueueDensity(value: unknown): QueueDensity {
  return value === 'comfortable' ? 'comfortable' : 'compact';
}

/** How the reader looks at the queue: lane, filters, sort, density and page. */
export type QueueFilters = {
  readonly activeLane: QueueLane;
  readonly authorFilter: string | null;
  readonly sortBy: QueueSortOrder;
  readonly slaBreachOnly: boolean;
  readonly searchQuery: string;
  readonly density: QueueDensity;
  readonly page: number;
};

export type LaneCount = { readonly lane: QueueLane; readonly count: number };

export type QueueAuthor = {
  readonly username: string;
  readonly label: string;
  readonly count: number;
};

export type DormantConcentration = {
  readonly author: string;
  readonly label: string;
  readonly count: number;
  readonly mrIds: readonly string[];
  readonly platform: PullRequestPlatform;
};

export type ReviewQueueModel = {
  readonly filters: QueueFilters;
  readonly dormantThresholdDays: number;
  readonly reviewSla: ReviewSlaConfig;
  readonly laneSlaBreachCount: number;
  /** Breached rows of every active lane, whatever the filters (the settings SLA impact). */
  readonly totalSlaBreachCount: number;
  readonly pageSize: number;
  readonly totalRows: number;
  readonly totalPages: number;
  readonly pageStart: number;
  readonly pageEnd: number;
  readonly pageRows: readonly PullRequestRow[];
  readonly lanes: readonly LaneCount[];
  /** Rows of every lane after the author filter and the search (the queue badge). */
  readonly visibleCount: number;
  readonly authors: readonly QueueAuthor[];
  /** The filtered and sorted rows of the active lane, every page. */
  readonly rows: readonly PullRequestRow[];
  /** Every row of every lane, unfiltered, so a selected row stays reachable. */
  readonly allRows: readonly PullRequestRow[];
  readonly dormantIds: readonly string[];
  readonly dormantConcentrations: readonly DormantConcentration[];
};

export type ReviewQueueModelInput = {
  readonly rows: readonly PullRequestRow[];
  readonly filters: QueueFilters;
  readonly dormantThresholdDays: number;
  readonly reviewSla: ReviewSlaConfig;
  readonly nowMilliseconds: number;
};

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

export function matchesSearchQuery(row: PullRequestRow, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const numberPlain = String(row.mrNumber);
  return [numberPlain, `${row.prefix}${numberPlain}`, row.subject, row.rawTitle, row.scope ?? '']
    .join(' ')
    .toLowerCase()
    .includes(normalizedQuery);
}

function elapsedOf(row: PullRequestRow, nowMilliseconds: number): number {
  if (row.sla) return row.sla.elapsedMilliseconds;
  if (row.lastActivity !== null) {
    const parsed = Date.parse(row.lastActivity);
    if (!Number.isNaN(parsed)) return Math.max(0, nowMilliseconds - parsed);
  }
  return row.idleDays * DAY_MILLISECONDS;
}

type RowComparator = (left: PullRequestRow, right: PullRequestRow) => number;

function compareRows(lane: QueueLane, sortBy: QueueSortOrder, now: number): RowComparator {
  const newestFirst: RowComparator = (left, right) => elapsedOf(left, now) - elapsedOf(right, now);
  if (lane === 'review') {
    return (left, right) => {
      const runningDifference =
        (left.jobStatus === 'running' ? 0 : 1) - (right.jobStatus === 'running' ? 0 : 1);
      return runningDifference !== 0 ? runningDifference : compareBySlaUrgency(left, right);
    };
  }
  if (ACTIVE_SLA_LANES.has(lane)) {
    if (sortBy === 'oldest') return (left, right) => elapsedOf(right, now) - elapsedOf(left, now);
    if (sortBy === 'newest') return newestFirst;
    return compareBySlaUrgency;
  }
  if (sortBy === 'newest') return newestFirst;
  return (left, right) => right.idleDays - left.idleDays;
}

function authorsOf(rows: readonly PullRequestRow[]): readonly QueueAuthor[] {
  const byUsername = new Map<string, QueueAuthor>();
  for (const row of rows) {
    if (!row.author) continue;
    const existing = byUsername.get(row.author.username);
    byUsername.set(row.author.username, {
      username: row.author.username,
      label: row.author.label,
      count: (existing?.count ?? 0) + 1,
    });
  }
  return [...byUsername.values()].sort((left, right) => left.label.localeCompare(right.label));
}

function dormantConcentrationsOf(rows: readonly PullRequestRow[]): DormantConcentration[] {
  const byAuthor = new Map<string, DormantConcentration>();
  for (const row of rows) {
    if (row.lane !== 'dormant' || !row.author) continue;
    const existing = byAuthor.get(row.author.username);
    byAuthor.set(row.author.username, {
      author: row.author.username,
      label: existing?.label ?? row.author.label,
      count: (existing?.count ?? 0) + 1,
      mrIds: [...(existing?.mrIds ?? []), row.id],
      platform: existing?.platform ?? row.platform,
    });
  }
  return [...byAuthor.values()]
    .filter((entry) => entry.count >= DORMANT_CONCENTRATION_THRESHOLD)
    .sort((left, right) => right.count - left.count);
}

function isBreach(row: PullRequestRow): boolean {
  return ACTIVE_SLA_LANES.has(row.lane) && row.sla?.state === 'breach';
}

/** Legacy `buildReviewQueueModel`: filters, counts, sorts and pages the rows of the active lane. */
export function buildReviewQueueModel(input: ReviewQueueModelInput): ReviewQueueModel {
  const { filters } = input;
  const normalizedQuery = filters.searchQuery.trim().toLowerCase();
  const pageSize = PAGE_SIZE_BY_DENSITY[filters.density];
  const authorScopedRows = filters.authorFilter
    ? input.rows.filter((row) => row.author?.username === filters.authorFilter)
    : input.rows;
  const visibleRows = authorScopedRows.filter((row) => matchesSearchQuery(row, normalizedQuery));
  const laneRows = visibleRows.filter((row) => row.lane === filters.activeLane);
  const filteredLaneRows = filters.slaBreachOnly
    ? laneRows.filter((row) => row.sla?.state === 'breach')
    : laneRows;
  const rows = [...filteredLaneRows].sort(
    compareRows(filters.activeLane, filters.sortBy, input.nowMilliseconds),
  );
  const totalRows = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const page = Math.max(1, Math.min(totalPages, filters.page));
  const pageStart = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const pageEnd = totalRows === 0 ? 0 : Math.min(totalRows, page * pageSize);
  const lanes = QUEUE_LANES.map((lane) => ({
    lane,
    count: visibleRows.filter((row) => row.lane === lane).length,
  }));
  return {
    filters: { ...filters, page },
    dormantThresholdDays: input.dormantThresholdDays,
    reviewSla: input.reviewSla,
    laneSlaBreachCount: laneRows.filter(isBreach).length,
    totalSlaBreachCount: input.rows.filter(isBreach).length,
    pageSize,
    totalRows,
    totalPages,
    pageStart,
    pageEnd,
    pageRows: totalRows === 0 ? [] : rows.slice(pageStart - 1, pageEnd),
    lanes,
    visibleCount: visibleRows.length,
    authors: authorsOf(input.rows),
    rows,
    allRows: input.rows,
    dormantIds: visibleRows.filter((row) => row.lane === 'dormant').map((row) => row.id),
    dormantConcentrations: dormantConcentrationsOf(input.rows),
  };
}
