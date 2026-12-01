/**
 * Dashboard module — Blameless Team tab entry point (SPEC-240).
 */

import { icon } from './icons.js';
import { buildTeamViewModel, renderTeamViewHtml } from './teamView.js';

/**
 * @param {Record<string, any> | null} teamData
 * @param {(key: string, params?: Record<string, string | number>) => string} translate
 * @param {Array<Record<string, any>>} [queueRows]
 * @returns {string}
 */
export function renderTeamTab(teamData, translate, queueRows = []) {
  if (!teamData || teamData.isEmpty) {
    return `<div class="empty-state">${icon('users')} ${translate('team.noData')}</div>`;
  }
  const model = buildTeamViewModel(teamData, queueRows, Date.now());
  return renderTeamViewHtml(model, translate);
}

/**
 * @param {string} projectPath
 * @param {(key: string, params?: Record<string, string | number>) => string} translate
 * @param {string} apiUrl
 */
export async function fetchAndRenderTeamTab(projectPath, translate, apiUrl) {
  const container = document.getElementById('team-tab-content');
  if (!container) return;

  container.innerHTML = `<div class="empty-state team-loading">${icon('loader-circle', 'spinning')} ${translate('team.loading')}</div>`;

  try {
    const response = await fetch(
      `${apiUrl}/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
    );
    const data = await response.json();
    container.innerHTML = renderTeamTab(data, translate);
  } catch (error) {
    console.error('Error fetching team intelligence:', error);
    container.innerHTML = `<div class="empty-state">${translate('team.noData')}</div>`;
  }
}
