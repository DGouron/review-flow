import type { LoadingSource } from '@/frontend/shared/shell/activityPorts.js';

export const LOADING_SOURCES: readonly LoadingSource[] = [
  'status',
  'reviewFiles',
  'stats',
  'mrTracking',
];

export type LoadingCounters = Readonly<Record<LoadingSource, number>>;

export type LoadingState = {
  readonly counters: LoadingCounters;
  readonly hasLoadedStatusOnce: boolean;
};

export const IDLE_LOADING_STATE: LoadingState = {
  counters: { status: 0, reviewFiles: 0, stats: 0, mrTracking: 0 },
  hasLoadedStatusOnce: false,
};

export function startLoading(state: LoadingState, source: LoadingSource): LoadingState {
  return { ...state, counters: { ...state.counters, [source]: state.counters[source] + 1 } };
}

/** Legacy: the status counts as loaded once, before its counter drops. */
export function finishLoading(state: LoadingState, source: LoadingSource): LoadingState {
  return {
    hasLoadedStatusOnce: state.hasLoadedStatusOnce || source === 'status',
    counters: { ...state.counters, [source]: Math.max(0, state.counters[source] - 1) },
  };
}

export function isLoading(state: LoadingState): boolean {
  return LOADING_SOURCES.some((source) => state.counters[source] > 0);
}

/** Legacy `getLoadingPresentation`: once the status loaded, a status / MR-tracking refresh alone is quiet. */
export function isQuietRefresh(state: LoadingState): boolean {
  if (!isLoading(state)) return false;
  const { counters } = state;
  const hasHeavyRefresh = counters.reviewFiles > 0 || counters.stats > 0;
  const hasPollingRefresh = counters.status > 0 || counters.mrTracking > 0;
  return state.hasLoadedStatusOnce && hasPollingRefresh && !hasHeavyRefresh;
}

/** Legacy `getQuietRefreshSectionIdentifiers`. */
export function quietRefreshSectionIds(state: LoadingState): readonly string[] {
  if (!isQuietRefresh(state)) return [];
  return [
    ...(state.counters.mrTracking > 0 ? ['pending-fix-section'] : []),
    ...(state.counters.status > 0
      ? ['active-reviews-section', 'active-followups-section', 'completed-reviews-section']
      : []),
  ];
}

export function firstLoadingSource(state: LoadingState): LoadingSource | null {
  return LOADING_SOURCES.find((source) => state.counters[source] > 0) ?? null;
}
