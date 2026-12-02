import type { BriefState } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import { IDLE_BRIEF } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type { TrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';

export type PanelTab = 'pr' | 'ember';

/** The pull request the queue selected, as it handed it over. */
export type PanelSelection = {
  readonly projectPath: string | null;
  readonly row: PullRequestRow;
  readonly pageRowIds: readonly string[];
  readonly trackedMergeRequest: TrackedMergeRequest | null;
};

/** A queue request for the drawer, its tracked merge request read (legacy selection changes). */
export type SelectionRequest =
  | ({ readonly reason: 'select' | 'explain' | 'refresh' } & PanelSelection)
  | { readonly reason: 'clear' };

/** Legacy `drawerOpen`, `panelTab`, `selectedMrId` (as the queue publishes it) and `briefStates`. */
export type SidePanelState = {
  readonly isOpen: boolean;
  readonly tab: PanelTab;
  readonly selection: PanelSelection | null;
  readonly briefs: Readonly<Record<string, BriefState>>;
};

export const INITIAL_SIDE_PANEL: SidePanelState = {
  isOpen: false,
  tab: 'ember',
  selection: null,
  briefs: {},
};

/**
 * `select` / `explain` open the PR tab, `refresh` only updates the row, `clear` drops it and comes
 * back to Ember (legacy `panelTab = 'ember'` after a mark-as-merged or a member focus).
 */
export function followDetailRequest(
  state: SidePanelState,
  request: SelectionRequest,
): SidePanelState {
  if (request.reason === 'clear') return { ...state, selection: null, tab: 'ember' };
  const selection: PanelSelection = {
    projectPath: request.projectPath,
    row: request.row,
    pageRowIds: request.pageRowIds,
    trackedMergeRequest: request.trackedMergeRequest,
  };
  if (request.reason === 'refresh') return { ...state, selection };
  return { ...state, selection, tab: 'pr', isOpen: true };
}

export function openPanel(state: SidePanelState, tab: PanelTab): SidePanelState {
  return { ...state, isOpen: true, tab };
}

export function closePanel(state: SidePanelState): SidePanelState {
  return { ...state, isOpen: false };
}

export function showTab(state: SidePanelState, tab: PanelTab): SidePanelState {
  return { ...state, tab };
}

export function withBrief(state: SidePanelState, mrId: string, brief: BriefState): SidePanelState {
  return { ...state, briefs: { ...state.briefs, [mrId]: brief } };
}

/** Choosing a project tab closes the drawer and forgets every brief (legacy `activateProjectTab`). */
export function leaveProject(state: SidePanelState): SidePanelState {
  return { ...state, isOpen: false, briefs: {} };
}

export function briefOf(state: SidePanelState, mrId: string): BriefState {
  return state.briefs[mrId] ?? IDLE_BRIEF;
}

export function explainingIdsOf(state: SidePanelState): readonly string[] {
  return Object.entries(state.briefs)
    .filter(([, brief]) => brief.status === 'loading')
    .map(([mrId]) => mrId);
}

/** The drawer shows the selected pull request on the queue view only (legacy `selectedQueueRow`). */
export function visibleSelection(
  state: SidePanelState,
  view: ShellViewName,
): PanelSelection | null {
  return view === 'queue' ? state.selection : null;
}

/** The PR tab is active only when chosen and a pull request is shown; otherwise Ember is. */
export function shownTab(selection: PanelSelection | null, tab: PanelTab): PanelTab {
  return tab === 'pr' && selection !== null ? 'pr' : 'ember';
}

/** Where the drawer state lives (an `ObservableValue` owned by the composition). */
export interface SidePanelStore {
  current(): SidePanelState;
  set(state: SidePanelState): void;
}
