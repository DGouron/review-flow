/**
 * Dashboard module — high-density review queue rendering (SPEC-230, SPEC-237, SPEC-238, SPEC-239).
 *
 * Humble rendering of the model built by reviewQueue.js: 7 lane tabs with the
 * lane breach toggle, context line, single-line triage toolbar, 5-column
 * semantic table, pagination bar, and floating bottom bulk-action bar. Exports both granular pure slot
 * renderers (for focus-preserving surgical patching in index.html) and the
 * composed `renderReviewQueueHtml`.
 */

import { escapeHtml, sanitizeHttpUrl } from './html.js';
import { icon } from './icons.js';
import { DEFAULT_QUEUE_SORT, DORMANT_AFTER_DAYS, QUEUE_SORT_OPTIONS } from './reviewQueue.js';
import { formatSlaDuration, renderSlaCompactIndicator, waitUnitsOf } from './reviewSla.js';
import { DEFAULT_QUEUE_DENSITY, normalizeQueueDensity } from './shellPreferences.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

const DAY_MS = 24 * 60 * 60 * 1000;
const UNSELECTABLE_LANES = new Set(['review', 'pending']);

function isSelectable(row) {
  return !UNSELECTABLE_LANES.has(row.lane);
}

function platformLabelOf(platform) {
  return platform === 'gitlab' ? 'GitLab' : 'GitHub';
}

function thresholdDaysOf(model) {
  return typeof model.dormantThresholdDays === 'number'
    ? model.dormantThresholdDays
    : DORMANT_AFTER_DAYS;
}

/**
 * @param {number} idleDays
 * @param {Translate} t
 * @returns {string}
 */
export function formatIdleAge(idleDays, t) {
  if (idleDays <= 0) return t('queue.age.today');
  if (idleDays === 1) return t('queue.age.yesterday');
  if (idleDays <= DORMANT_AFTER_DAYS) return t('queue.age.days', { count: idleDays });
  return t('queue.age.months', { count: Math.max(1, Math.round(idleDays / 30)) });
}

/**
 * @param {string} url
 * @param {string} prefix
 * @returns {string}
 */
export function approvalUrlOf(url, prefix) {
  const safeUrl = sanitizeHttpUrl(url);
  if (safeUrl === '#' || prefix !== '#') return safeUrl;
  return `${safeUrl.replace(/\/$/, '')}/files`;
}

function renderSlaToggleHtml(model, t) {
  const count = typeof model.laneSlaBreachCount === 'number' ? model.laneSlaBreachCount : 0;
  const isActive = model.slaBreachOnly === true;
  const classes = ['queue-sla-toggle', isActive ? 'is-active' : '', count > 0 ? 'has-breaches' : '']
    .filter(Boolean)
    .join(' ');
  return `<button type="button" class="${classes}" data-action="toggle-sla-breach" aria-pressed="${isActive ? 'true' : 'false'}" aria-label="${escapeHtml(t('queue.sla.filterBreach'))}">${icon('flame')}<span class="mono">${escapeHtml(t('queue.sla.breachCount', { count }))}</span></button>`;
}

export function renderQueueTabsHtml(model, t) {
  const days = thresholdDaysOf(model);
  const tabs = model.lanes
    .map((lane) => {
      const isActive = lane.key === model.activeLane;
      return `<button type="button" class="queue-tab${isActive ? ' is-active' : ''}" data-action="lane" data-lane="${lane.key}" aria-current="${isActive ? 'page' : 'false'}"><span class="queue-tab-label">${escapeHtml(t(`queue.lane.${lane.key}`))}</span><span class="queue-tab-actor">${escapeHtml(t(`queue.lane.${lane.key}.actor`, { days }))}</span><span class="count">${lane.count}</span></button>`;
    })
    .join('');
  return `<div class="queue-head"><nav class="queue-tabs" aria-label="${escapeHtml(t('queue.lanesLabel'))}">${tabs}</nav>${renderSlaToggleHtml(model, t)}</div>`;
}

export function renderQueueContextHtml(model, t, options = {}) {
  const days = thresholdDaysOf(model);
  const lane = model.activeLane;
  const isDormant = lane === 'dormant' && model.dormantIds.length > 0;
  const nudgeLabel =
    options.armedNudge === 'all'
      ? t('queue.action.confirmNudgeAll', { count: model.dormantIds.length })
      : t('queue.action.nudgeAll');
  const nudgeButton = isDormant
    ? `<button type="button" class="btn${options.armedNudge === 'all' ? ' btn-primary' : ''}" data-action="nudge-all">${escapeHtml(nudgeLabel)}</button>`
    : '';
  const slaTarget = t('queue.sla.target', {
    hours: model.reviewSla?.targetHours ?? 24,
    percent: model.reviewSla?.warningPercent ?? 75,
  });
  const laneName = `<strong>${escapeHtml(t(`queue.lane.${lane}`))}</strong> (${escapeHtml(t(`queue.lane.${lane}.actor`, { days }))})`;
  return `<div class="queue-context"><span class="queue-context-text">${laneName} — ${escapeHtml(t(`queue.context.${lane}`, { days }))}</span><span class="queue-context-sla mono">${escapeHtml(slaTarget)}</span>${nudgeButton}</div>`;
}

export function renderQueueToolbarHtml(model, t) {
  const searchQuery = typeof model.searchQuery === 'string' ? model.searchQuery : '';
  const authors = model.authors ?? [];
  const sortBy = QUEUE_SORT_OPTIONS.includes(model.sortBy) ? model.sortBy : DEFAULT_QUEUE_SORT;
  const density = normalizeQueueDensity(model.density ?? DEFAULT_QUEUE_DENSITY);
  const densityLabel = t(`queue.density.${density}`);
  const syncLabel = t('queue.action.syncThreads');

  const authorOptions = [
    `<option value=""${model.authorFilter === null ? ' selected' : ''}>${escapeHtml(t('queue.filter.everyone', { count: authors.length }))}</option>`,
    ...authors.map(
      (author) =>
        `<option value="${escapeHtml(author.username)}"${author.username === model.authorFilter ? ' selected' : ''}>@${escapeHtml(author.username)} (${author.count})</option>`,
    ),
  ].join('');

  const sortOptions = QUEUE_SORT_OPTIONS.map(
    (option) =>
      `<option value="${option}"${option === sortBy ? ' selected' : ''}>${escapeHtml(t(`queue.sort.${option}`))}</option>`,
  ).join('');

  return `<div class="queue-toolbar">
    <div class="queue-search-wrap">
      ${icon('search')}
      <input id="queue-search-input" name="queueSearch" type="search" class="queue-search-input" data-action="queue-search" value="${escapeHtml(searchQuery)}" placeholder="${escapeHtml(t('queue.search.placeholder'))}" aria-label="${escapeHtml(t('queue.search.label'))}" autocomplete="off">
      <kbd class="queue-search-kbd" aria-hidden="true">/</kbd>
    </div>
    <label class="queue-toolbar-select-wrap" for="queue-author-select">
      <span class="visually-hidden">${escapeHtml(t('queue.filter.author'))}</span>
      <select id="queue-author-select" name="queueAuthor" class="queue-toolbar-select" data-action="queue-author" aria-label="${escapeHtml(t('queue.filter.author'))}">${authorOptions}</select>
    </label>
    <label class="queue-toolbar-select-wrap" for="queue-sort-select">
      <span class="visually-hidden">${escapeHtml(t('queue.sort.label'))}</span>
      <select id="queue-sort-select" name="queueSort" class="queue-sort-select" data-action="queue-sort" aria-label="${escapeHtml(t('queue.sort.label'))}">${sortOptions}</select>
    </label>
    <div class="grow"></div>
    <button type="button" class="btn queue-density-toggle" data-action="queue-density" data-density="${density}" aria-pressed="${density === 'comfortable' ? 'true' : 'false'}" title="${escapeHtml(t('queue.density.toggle'))}">${icon('list')}${escapeHtml(densityLabel)}</button>
    <button type="button" class="btn btn-icon" data-action="sync-threads" aria-label="${escapeHtml(syncLabel)}" title="${escapeHtml(syncLabel)}">${icon('refresh-cw')}</button>
  </div>`;
}

export function renderQueueConcentrationBannersHtml(model, t) {
  const concentrations = model.dormantConcentrations ?? [];
  if (model.activeLane !== 'dormant' || concentrations.length === 0) return '';
  return concentrations
    .map((entry) => {
      const author = escapeHtml(entry.author);
      const platform = platformLabelOf(entry.platform);
      return `<div class="queue-concentration-banner" data-author="${author}">
        <span class="queue-concentration-text">${escapeHtml(t('queue.concentration.summary', { author: entry.author, count: entry.count }))}</span>
        <div class="queue-concentration-actions">
          <button type="button" class="btn btn-ghost" data-action="author" data-author="${author}">${escapeHtml(t('queue.action.filterAuthor', { author: entry.author }))}</button>
          <button type="button" class="btn" data-action="park-author" data-author="${author}">${escapeHtml(t('queue.action.parkAuthor', { count: entry.count }))}</button>
          <button type="button" class="btn btn-ghost" data-action="open-close-dormant" data-author="${author}">${escapeHtml(t('queue.action.closeOnPlatform', { platform }))}</button>
        </div>
      </div>`;
    })
    .join('');
}

function renderGrade(row, t) {
  if (row.lane === 'review') {
    const isRunning = row.jobStatus !== 'queued';
    const status = isRunning ? t('queue.status.running') : t('queue.status.queued');
    return `<span class="grade grade-running" title="${escapeHtml(status)}">${icon('loader-circle', isRunning ? 'spinning' : '')}</span>`;
  }
  const grade = row.outcome.grade;
  const title =
    row.outcome.verdict === null
      ? t('queue.grade.none')
      : t('queue.grade.title', {
          grade: grade ?? '—',
          verdict: t(`verdict.${row.outcome.verdict}`),
        });
  return `<span class="grade grade-${grade ?? 'none'}" title="${escapeHtml(title)}">${escapeHtml(grade ?? '—')}</span>`;
}

function renderRowAction(row, t, options) {
  const mrId = escapeHtml(row.id);
  const parkButton = `<button type="button" class="btn" data-action="park" data-mr-id="${mrId}">${escapeHtml(t('queue.action.park'))}</button>`;
  if (row.lane === 'approve') {
    return `<a class="btn btn-primary" href="${approvalUrlOf(row.url, row.prefix)}" target="_blank" rel="noopener noreferrer" data-action="approve" title="${escapeHtml(t('queue.action.approveTitle'))}">${escapeHtml(t('queue.action.approve'))}</a>`;
  }
  if (row.lane === 'fix') {
    return `<button type="button" class="btn" data-action="followup" data-mr-id="${mrId}">${escapeHtml(t('queue.action.followup'))}</button>`;
  }
  if (row.lane === 'pending') {
    const pendingId = escapeHtml(row.pendingId ?? '');
    const dismissLabel = escapeHtml(t('queue.action.dismiss'));
    return `<button type="button" class="btn btn-confirm" data-action="confirm-pending" data-pending-id="${pendingId}">${escapeHtml(t('queue.action.confirm'))}</button><button type="button" class="btn btn-icon" data-action="dismiss-pending" data-pending-id="${pendingId}" aria-label="${dismissLabel}" title="${dismissLabel}">${icon('x')}</button>`;
  }
  if (row.lane === 'oversized') {
    return `<button type="button" class="btn btn-force" data-action="force-launch" data-mr-id="${mrId}">${escapeHtml(t('queue.action.force'))}</button>`;
  }
  if (row.lane === 'review') {
    const tribunalButton = row.jobId
      ? `<button type="button" class="btn btn-tribunal" data-action="open-tribunal" data-job-id="${escapeHtml(row.jobId)}" data-mr-number="${row.mrNumber}"><span class="dot dot-live" aria-hidden="true"></span>${escapeHtml(t('tribunal.cta'))}</button>`
      : '';
    return `${tribunalButton}<button type="button" class="btn btn-cancel" data-action="cancel" data-job-id="${escapeHtml(row.jobId ?? '')}" data-mr-number="${row.mrNumber}">${escapeHtml(t('queue.action.cancel'))}</button>`;
  }
  if (row.lane === 'parked') {
    return `<button type="button" class="btn" data-action="unpark" data-mr-id="${mrId}">${escapeHtml(t('queue.action.unpark'))}</button>`;
  }
  const armed = options.armedNudge === row.id;
  return `<button type="button" class="btn${armed ? ' btn-primary' : ''}" data-action="nudge" data-mr-id="${mrId}">${escapeHtml(armed ? t('queue.action.confirmNudge') : t('queue.action.nudge'))}</button>${parkButton}`;
}

function renderExplainButton(row, t, options) {
  const isLoading = options.briefStatusById?.[row.id] === 'loading';
  const label = t('brief.explainRow', { number: `${row.prefix}${row.mrNumber}` });
  return `<button type="button" class="btn btn-ask" data-action="explain" data-mr-id="${escapeHtml(row.id)}" aria-label="${escapeHtml(label)}"${isLoading ? ' aria-busy="true"' : ''}>${icon(isLoading ? 'loader-circle' : 'circle-help', isLoading ? 'spinning' : '')}${escapeHtml(t('brief.explain'))}</button>`;
}

function renderRowCheckbox(row, t, options) {
  if (!isSelectable(row)) return '';
  const checked = (options.selectedIds ?? []).includes(row.id) ? ' checked' : '';
  const label = t('queue.action.selectRow', { number: `${row.prefix}${row.mrNumber}` });
  return `<input type="checkbox" class="queue-row-checkbox" data-action="toggle-select" data-mr-id="${escapeHtml(row.id)}" aria-label="${escapeHtml(label)}"${checked}>`;
}

function renderIdentityCell(row, t) {
  const breaking = row.breaking
    ? `<span class="chip chip-danger mono" title="${escapeHtml(t('queue.chip.breaking'))}">!</span>`
    : '';
  const scope = row.scope ? `<span class="chip chip-mono">${escapeHtml(row.scope)}</span>` : '';
  const author = row.author
    ? `<span class="queue-author" title="${escapeHtml(row.author.label)}">@${escapeHtml(row.author.username)}</span>`
    : '';
  const reason = `<span class="queue-reason tone-${row.reason.tone}">· ${escapeHtml(t(row.reason.key, row.reason.params))}</span>`;
  return `<div class="queue-cell-identity"><button type="button" class="queue-row-title" data-action="select" data-mr-id="${escapeHtml(row.id)}"><span class="mr-number mono">${escapeHtml(row.prefix)}${row.mrNumber}</span><span class="queue-row-subject">${escapeHtml(row.subject)}</span></button>${breaking}${scope}${author}${reason}</div>`;
}

function renderWaitCell(row, t) {
  if (row.lane === 'review') {
    const status =
      row.jobStatus === 'queued' ? t('queue.status.queued') : t('queue.status.running');
    return `<span class="queue-running mono${row.jobStatus === 'queued' ? '' : ' is-running'}"><span class="dot dot-live" aria-hidden="true"></span>${escapeHtml(status)}</span>`;
  }
  if (row.sla) return renderSlaCompactIndicator(row.sla, t);
  const wait = formatSlaDuration((row.idleDays ?? 0) * DAY_MS, waitUnitsOf(t));
  return `<span class="queue-sla-excluded mono">${escapeHtml(t('queue.sla.excluded', { wait }))}</span>`;
}

function renderThreadsSlaCell(row, t) {
  const threads =
    row.threads.total > 0
      ? `<span class="queue-threads mono tone-${row.threads.tone}">${row.threads.open}/${row.threads.total}</span>`
      : '';
  return `<div class="queue-cell-sla">${threads}${renderWaitCell(row, t)}</div>`;
}

function renderRow(row, t, options) {
  const isSelected = row.id === options.selectedId;
  const isChecked = (options.selectedIds ?? []).includes(row.id);
  const isCursor = row.id === options.cursorId;
  const openLabel = t('queue.action.open');
  const rowClasses = [
    'queue-row',
    isSelected ? 'is-selected' : '',
    isChecked ? 'is-checked' : '',
    isCursor ? 'is-cursor' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<tr class="${rowClasses}" data-mr-id="${escapeHtml(row.id)}">
    <td class="queue-col-select">${renderRowCheckbox(row, t, options)}</td>
    <td class="queue-col-grade">${renderGrade(row, t)}</td>
    <td class="queue-col-pr">${renderIdentityCell(row, t)}</td>
    <td class="queue-col-sla">${renderThreadsSlaCell(row, t)}</td>
    <td class="queue-col-actions"><div class="queue-row-side">${renderRowAction(row, t, options)}${row.lane === 'pending' ? '' : renderExplainButton(row, t, options)}<a class="btn btn-icon" href="${sanitizeHttpUrl(row.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(openLabel)}" title="${escapeHtml(openLabel)}">${icon('external-link')}</a></div></td>
  </tr>`;
}

export function renderQueueTableHtml(model, t, options = {}) {
  const safeOptions = {
    selectedId: null,
    selectedIds: [],
    cursorId: null,
    armedNudge: null,
    isLoading: false,
    briefStatusById: {},
    thresholdDays: thresholdDaysOf(model),
    ...options,
  };
  const pageRows = model.pageRows ?? model.rows;
  const density = normalizeQueueDensity(model.density ?? DEFAULT_QUEUE_DENSITY);
  const selectableOnPage = pageRows.filter(isSelectable);
  const allPageSelected =
    selectableOnPage.length > 0 &&
    selectableOnPage.every((row) => safeOptions.selectedIds.includes(row.id));

  if (pageRows.length === 0) {
    const emptyKey = safeOptions.isLoading ? 'queue.loading' : 'queue.empty';
    return `<div class="queue-table-wrap"><table class="queue-table" data-density="${density}"><tbody><tr><td colspan="5" class="queue-empty">${escapeHtml(t(emptyKey))}</td></tr></tbody></table></div>`;
  }

  const selectAllInput = UNSELECTABLE_LANES.has(model.activeLane)
    ? ''
    : `<input type="checkbox" class="queue-row-checkbox" data-action="toggle-select-page" aria-label="${escapeHtml(t('queue.table.selectAll'))}"${allPageSelected ? ' checked' : ''}>`;

  return `<div class="queue-table-wrap"><table class="queue-table" data-density="${density}">
    <thead>
      <tr>
        <th class="queue-col-select">${selectAllInput}</th>
        <th class="queue-col-grade">${escapeHtml(t('queue.table.grade'))}</th>
        <th class="queue-col-pr">${escapeHtml(t('queue.table.pr'))}</th>
        <th class="queue-col-sla">${escapeHtml(t('queue.table.threadsSla'))} (<span class="mono">${model.reviewSla?.targetHours ?? 24}h</span>)</th>
        <th class="queue-col-actions">${escapeHtml(t('queue.table.actions'))}</th>
      </tr>
    </thead>
    <tbody>${pageRows.map((row) => renderRow(row, t, safeOptions)).join('')}</tbody>
  </table></div>`;
}

export function renderQueuePaginationHtml(model, t) {
  const totalRows = typeof model.totalRows === 'number' ? model.totalRows : model.rows.length;
  const page = typeof model.page === 'number' ? model.page : 1;
  const totalPages = typeof model.totalPages === 'number' ? model.totalPages : 1;
  const start = typeof model.pageStart === 'number' ? model.pageStart : totalRows === 0 ? 0 : 1;
  const end = typeof model.pageEnd === 'number' ? model.pageEnd : totalRows;
  const rangeText = t('queue.pagination.range', { start, end, total: totalRows });
  const pageText = t('queue.pagination.page', { page, totalPages });
  const hints = [
    ['<kbd>j</kbd>/<kbd>k</kbd>', 'queue.kbd.move'],
    ['<kbd>x</kbd>', 'queue.kbd.select'],
    ['<kbd>Enter</kbd>', 'queue.kbd.details'],
    ['<kbd>/</kbd>', 'queue.kbd.filter'],
  ]
    .map(([keys, labelKey]) => `<span>${keys} ${escapeHtml(t(labelKey))}</span>`)
    .join('');
  return `<div class="queue-pagination">
    <div class="queue-pagination-left">
      <span class="queue-pagination-range mono">${escapeHtml(rangeText)}</span>
      <div class="queue-pagination-controls">
        <button type="button" class="queue-page-button" data-action="page-prev" aria-label="${escapeHtml(t('queue.pagination.prev'))}"${page <= 1 ? ' disabled' : ''}>←</button>
        <span class="queue-pagination-page mono">${escapeHtml(pageText)}</span>
        <button type="button" class="queue-page-button" data-action="page-next" aria-label="${escapeHtml(t('queue.pagination.next'))}"${page >= totalPages ? ' disabled' : ''}>→</button>
      </div>
    </div>
    <div class="queue-pagination-hints mono" aria-hidden="true">${hints}</div>
  </div>`;
}

export function renderQueueBulkBarHtml(model, t, options = {}) {
  const visibleIds = new Set(model.rows.map((row) => row.id));
  const selectedInLane = (options.selectedIds ?? []).filter((id) => visibleIds.has(id));
  if (selectedInLane.length === 0) return '';
  const platform = platformLabelOf(model.rows[0]?.platform);
  const countText =
    selectedInLane.length === 1
      ? t('queue.bulk.selectedOne')
      : t('queue.bulk.selectedMany', { count: selectedInLane.length });

  let actions = '';
  if (model.activeLane === 'parked') {
    actions = `<button type="button" class="btn btn-primary" data-action="bulk-unpark">${escapeHtml(t('queue.action.unpark'))}</button>`;
  } else if (model.activeLane === 'fix') {
    actions = `<button type="button" class="btn btn-primary" data-action="bulk-followup">${escapeHtml(t('queue.bulk.followup'))}</button><button type="button" class="btn" data-action="bulk-park">${escapeHtml(t('queue.action.park'))}</button>`;
  } else if (model.activeLane === 'dormant') {
    actions = `<button type="button" class="btn" data-action="bulk-nudge">${escapeHtml(t('queue.bulk.nudge'))}</button><button type="button" class="btn btn-primary" data-action="bulk-park">${escapeHtml(t('queue.action.park'))}</button><button type="button" class="btn" data-action="open-close-selected">${escapeHtml(t('queue.action.closeOnPlatform', { platform }))}</button>`;
  } else {
    actions = `<button type="button" class="btn btn-primary" data-action="bulk-park">${escapeHtml(t('queue.action.park'))}</button>`;
  }

  return `<div class="queue-bulk-bar queue-bulk-bar--floating" role="region" aria-live="polite"><span class="queue-bulk-count mono">${escapeHtml(countText)}</span><span class="queue-bulk-separator" aria-hidden="true"></span><div class="queue-bulk-actions">${actions}<button type="button" class="btn btn-ghost" data-action="clear-selection">${escapeHtml(t('queue.action.clearSelection'))}</button></div></div>`;
}

/**
 * @param {ReturnType<typeof import('./reviewQueue.js').buildReviewQueueModel>} model
 * @param {Translate} t
 * @param {{ selectedId?: string | null, selectedIds?: string[], cursorId?: string | null, armedNudge?: string | null, isLoading?: boolean, briefStatusById?: Record<string, string> }} [options]
 * @returns {string}
 */
export function renderReviewQueueHtml(model, t, options = {}) {
  const safeOptions = {
    selectedId: null,
    selectedIds: [],
    cursorId: null,
    armedNudge: null,
    isLoading: false,
    briefStatusById: {},
    thresholdDays: thresholdDaysOf(model),
    ...options,
  };
  return `${renderQueueTabsHtml(model, t)}${renderQueueContextHtml(model, t, safeOptions)}${renderQueueToolbarHtml(model, t)}${renderQueueConcentrationBannersHtml(model, t)}${renderQueueTableHtml(model, t, safeOptions)}${renderQueuePaginationHtml(model, t)}${renderQueueBulkBarHtml(model, t, safeOptions)}`;
}
