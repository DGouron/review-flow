/**
 * Dashboard module — the top-level views (SPEC-230, SPEC-234).
 */

import { escapeHtml } from './html.js';

export const DASHBOARD_VIEWS = ['queue', 'tribunal', 'team', 'worktrees', 'monitoring'];
const STORAGE_KEY_ACTIVE_VIEW = 'review-flow-active-view';

/**
 * @param {string | null | undefined} view
 * @returns {'queue' | 'tribunal' | 'team' | 'worktrees' | 'monitoring'}
 */
export function normalizeView(view) {
  return DASHBOARD_VIEWS.includes(view) ? view : 'queue';
}

/**
 * @param {string} activeView
 * @param {{ queue?: number, tribunalLive?: boolean, team?: number, worktrees?: number }} badges
 * @param {(key: string, params?: Record<string, string | number>) => string} t
 * @returns {string}
 */
export function renderViewNavHtml(activeView, badges, t) {
  return DASHBOARD_VIEWS.map((view) => {
    const isActive = view === activeView;
    const liveDot =
      view === 'tribunal' && badges?.tribunalLive
        ? '<span class="dot dot-live tribunal-live-dot" aria-hidden="true"></span>'
        : '';
    const liveBadge =
      view === 'tribunal' && badges?.tribunalLive
        ? '<span class="nav-live-pill mono">LIVE</span>'
        : '';
    const badge = badges?.[view] ? `<span class="count">${badges[view]}</span>` : liveBadge;
    return `<button type="button" class="nav-button${isActive ? ' is-active' : ''}" data-action="view" data-view="${view}" aria-current="${isActive ? 'page' : 'false'}">${liveDot}${escapeHtml(t(`shell.view.${view}`))}${badge}</button>`;
  }).join('');
}

/** @returns {'queue' | 'team' | 'worktrees' | 'monitoring'} */
export function readActiveView() {
  try {
    return normalizeView(localStorage.getItem(STORAGE_KEY_ACTIVE_VIEW));
  } catch {
    return 'queue';
  }
}

/** @param {string} view */
export function writeActiveView(view) {
  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_VIEW, normalizeView(view));
  } catch {
    // Storage may be unavailable (private mode); the view simply is not remembered.
  }
}
