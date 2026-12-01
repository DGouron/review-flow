/**
 * Dashboard module — Header capacity badge (SPEC-186).
 *
 * Pure functions, no global state, no DOM access. Builds a viewmodel for the
 * "running / total" reviews badge displayed in the dashboard header, and
 * renders the corresponding HTML snippet. The badge surfaces the total
 * parallelizable review capacity across all projects.
 */

import { escapeHtml } from './html.js';
import { t } from './i18n.js';

/**
 * @typedef {Object} HeaderCapacityInput
 * @property {number} running
 * @property {number} max
 * @property {number} [queued]
 */

/**
 * @typedef {Object} HeaderCapacityViewModel
 * @property {number} runningCount
 * @property {number} totalCapacity
 * @property {number} queuedCount
 * @property {string} label
 * @property {boolean} isSaturated
 */

/**
 * @param {HeaderCapacityInput} input
 * @returns {HeaderCapacityViewModel}
 */
export function buildHeaderCapacityViewModel(input) {
  const running = Number.isFinite(input.running) ? input.running : 0;
  const max = Number.isFinite(input.max) ? input.max : 0;
  const queued = Number.isFinite(input.queued) ? input.queued : 0;
  return {
    runningCount: running,
    totalCapacity: max,
    queuedCount: queued,
    label: `${running} / ${max}`,
    isSaturated: max > 0 && running >= max,
  };
}

/**
 * @param {HeaderCapacityViewModel} viewModel
 * @returns {string}
 */
export function renderHeaderCapacityBadgeHtml(viewModel) {
  const saturatedClass = viewModel.isSaturated ? ' header-capacity-badge--saturated' : '';
  const titleText = viewModel.isSaturated
    ? t('shell.capacity.saturated')
    : t('shell.capacity.title');
  return `<button type="button" id="header-capacity-badge" class="pill header-capacity-badge${saturatedClass}" data-action="toggle-capacity" aria-expanded="false" aria-controls="capacity-popover" title="${escapeHtml(titleText)}"><span class="live-radar" aria-hidden="true"></span><span class="mono"><strong>${viewModel.runningCount}</strong>/${viewModel.totalCapacity} · <span class="header-capacity-queued">${viewModel.queuedCount ?? 0}</span></span></button>`;
}

/**
 * Renders the live AI Workers capacity popover content (SPEC-239).
 *
 * @param {HeaderCapacityViewModel} viewModel
 * @param {Array<Record<string, unknown>>} activeJobs
 * @param {(key: string, params?: Record<string, string | number>) => string} translate
 * @returns {string}
 */
export function renderCapacityPopoverHtml(viewModel, activeJobs = [], translate = t) {
  const jobs = Array.isArray(activeJobs) ? activeJobs : [];
  const running = jobs.filter((job) => job.status !== 'queued');
  const queued = jobs.filter((job) => job.status === 'queued');
  const itemsHtml =
    running.length === 0
      ? `<div class="capacity-popover-empty">${escapeHtml(translate('shell.capacity.idle'))}</div>`
      : running
          .map((job) => {
            const prefix = String(job.id ?? '').startsWith('gitlab') ? '!' : '#';
            const title = String(job.title ?? '');
            const project = String(job.project ?? '');
            return `<div class="capacity-popover-item"><div class="capacity-popover-meta"><span class="mono">${escapeHtml(prefix)}${escapeHtml(String(job.mrNumber ?? ''))}</span><span class="capacity-popover-project">${escapeHtml(project)}</span></div><div class="capacity-popover-title">${escapeHtml(title)}</div></div>`;
          })
          .join('');
  const queueFooter = `<div class="capacity-popover-footer mono">${escapeHtml(translate('shell.capacity.summary', { running: viewModel.runningCount, max: viewModel.totalCapacity, queued: queued.length }))}</div>`;
  return `<div class="popover-title">${escapeHtml(translate('shell.capacity.popoverTitle'))}</div><div class="capacity-popover-list">${itemsHtml}</div>${queueFooter}`;
}
