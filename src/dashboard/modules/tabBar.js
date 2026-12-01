/**
 * Dashboard module — tab bar humble object (SPEC-91).
 * Pure functions, no global state, no DOM access in render helpers.
 * localStorage is touched only by readActiveTab / writeActiveTab.
 *
 * Visual DNA: "Agentic OS" — see project_agentic_os_design_dna.md.
 */

import { STORAGE_KEY_ACTIVE_TAB } from './constants.js';
import { escapeHtml } from './html.js';

const OVERVIEW_TAB_ID = 'overview';
const OVERVIEW_TAB_LABEL = 'Overview';

/**
 * @typedef {Object} TabBarSlaSummary
 * @property {number} activeCount
 * @property {number} breachCount
 * @property {number} [targetHours]
 * @property {number} [warningPercent]
 */

/**
 * @typedef {Object} TabBarRepositoryInput
 * @property {string} name
 * @property {string} localPath
 * @property {boolean} enabled
 * @property {TabBarSlaSummary} [slaSummary]
 */

/**
 * @typedef {Object} TabBarBuildInput
 * @property {TabBarRepositoryInput[]} repositories
 * @property {string | null} activeTabId
 * @property {string} [overviewLabel]
 */

/**
 * @typedef {Object} TabBarTabViewModel
 * @property {string} id
 * @property {string} label
 * @property {boolean} isActive
 * @property {boolean} enabled
 * @property {TabBarSlaSummary | null} [slaSummary]
 */

/**
 * @typedef {Object} TabBarViewModel
 * @property {TabBarTabViewModel[]} tabs
 */

/**
 * @param {TabBarBuildInput} input
 * @returns {TabBarViewModel}
 */
export function buildTabBarModel(input) {
  const repositories = Array.isArray(input.repositories) ? input.repositories : [];
  const projectTabIds = new Set(repositories.map((repository) => repository.localPath));
  const activeTabIdMatchesProject =
    input.activeTabId !== null && projectTabIds.has(input.activeTabId);
  const effectiveActiveId = activeTabIdMatchesProject ? input.activeTabId : OVERVIEW_TAB_ID;

  const overviewTab = {
    id: OVERVIEW_TAB_ID,
    label: typeof input.overviewLabel === 'string' ? input.overviewLabel : OVERVIEW_TAB_LABEL,
    isActive: effectiveActiveId === OVERVIEW_TAB_ID,
    enabled: true,
  };
  const projectTabs = repositories.map((repository) => ({
    id: repository.localPath,
    label: repository.name,
    isActive: effectiveActiveId === repository.localPath,
    enabled: repository.enabled !== false,
    ...(repository.slaSummary ? { slaSummary: repository.slaSummary } : {}),
  }));

  return { tabs: [overviewTab, ...projectTabs] };
}

/**
 * @param {TabBarSlaSummary | null | undefined} slaSummary
 * @returns {string}
 */
function renderTabSlaCountsHtml(slaSummary) {
  if (!slaSummary) return '';
  const breachClass = slaSummary.breachCount > 0 ? ' is-breach' : '';
  return `<span class="dashboard-tab-counts"><span class="dashboard-tab-count mono">${slaSummary.activeCount}</span><span class="dashboard-tab-breach mono${breachClass}" data-sla-breach-count="${slaSummary.breachCount}">${slaSummary.breachCount}</span></span>`;
}

/**
 * @param {TabBarViewModel} viewModel
 * @returns {string}
 */
export function renderTabBarHtml(viewModel) {
  const buttons = viewModel.tabs
    .map((tab) => {
      const activeClass = tab.isActive ? ' is-active' : '';
      const enabledAttribute = tab.enabled ? 'true' : 'false';
      const countsHtml = renderTabSlaCountsHtml(tab.slaSummary);
      return `<button type="button" class="dashboard-tab${activeClass}" data-tab-id="${escapeHtml(tab.id)}" data-enabled="${enabledAttribute}" role="tab" aria-selected="${tab.isActive ? 'true' : 'false'}">${escapeHtml(tab.label)}${countsHtml}</button>`;
    })
    .join('');
  return `<nav class="dashboard-tab-bar" role="tablist">${buttons}</nav>`;
}

/**
 * @returns {string | null}
 */
export function readActiveTab() {
  try {
    return localStorage.getItem(STORAGE_KEY_ACTIVE_TAB);
  } catch {
    return null;
  }
}

/**
 * @param {string} tabId
 * @returns {void}
 */
export function writeActiveTab(tabId) {
  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_TAB, tabId);
  } catch {
    // localStorage may be unavailable (private mode, server-side rendering); ignore.
  }
}
