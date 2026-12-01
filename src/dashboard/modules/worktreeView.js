/**
 * Dashboard module — Worktrees view (SPEC-231).
 *
 * Renders the worktree pool overview (GET /api/worktrees) as counters, a
 * table that never overflows the page, the sweep and report retention card,
 * and the worktrees in error. Keeps the `data-action` hooks the dashboard
 * binds: sweep, force-cleanup, purge-reports.
 */

import { escapeHtml } from './html.js';
import { formatBytes } from './worktreePanel.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

/**
 * @param {number} ageSeconds
 * @param {Translate} t
 * @returns {string}
 */
export function formatWriteAge(ageSeconds, t) {
  const minutes = Math.max(0, Math.floor(ageSeconds / 60));
  if (minutes < 60) return t('worktree.age.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('worktree.age.hours', { count: hours });
  return t('queue.age.days', { count: Math.floor(hours / 24) });
}

/**
 * @param {string} nextSweepAt
 * @param {number} nowMs
 * @param {Translate} t
 * @returns {string}
 */
export function formatNextSweep(nextSweepAt, nowMs, t) {
  const nextMs = Date.parse(nextSweepAt);
  if (Number.isNaN(nextMs)) return String(nextSweepAt ?? '');
  const totalMinutes = Math.round((nextMs - nowMs) / 60000);
  if (totalMinutes <= 0) return t('worktree.sweep.imminent');
  return t('worktree.sweep.in', {
    hours: Math.floor(totalMinutes / 60),
    minutes: String(totalMinutes % 60).padStart(2, '0'),
  });
}

function shortPath(path) {
  const segments = String(path).split('/').filter(Boolean);
  return segments.length > 1 ? `…/${segments.at(-1)}` : String(path);
}

function renderHeader(t, options) {
  const purgeLabel = options.purgeArmed ? t('worktree.purge.confirm') : t('worktree.purge');
  const purgeClass = options.purgeArmed ? 'view-header-button is-armed' : 'view-header-button';
  return `<div class="view-header">
  <div class="view-header-text"><h2 id="i18n-view-worktrees">${escapeHtml(t('shell.view.worktrees'))}</h2><p class="view-header-subtitle">${escapeHtml(t('worktree.view.subtitle'))}</p></div>
  <div class="view-header-actions">
    <button type="button" class="view-header-button is-primary" data-action="sweep"><span class="worktree-sweep-label">${escapeHtml(t('worktree.sweep.now'))}</span></button>
    <button type="button" class="${purgeClass}" data-action="purge-reports">${escapeHtml(purgeLabel)}</button>
  </div>
</div>`;
}

function renderCounters(pool, t) {
  const counters = [
    ['total', 'worktree.stat.total', pool.totalCount],
    ['active', 'worktree.stat.active', pool.activeCount],
    ['idle', 'worktree.stat.idle', pool.idleCount],
    ['stale', 'worktree.stat.stale', pool.staleCount],
    ['disk', 'worktree.stat.disk', formatBytes(pool.totalSizeBytes)],
  ];
  return `<div class="wt-counters">${counters
    .map(
      ([metric, key, value]) =>
        `<div class="wt-counter"><div class="wt-counter-label">${escapeHtml(t(key))}</div><div class="wt-counter-value mono worktree-metric-value" data-metric="${metric}">${escapeHtml(String(value))}</div></div>`,
    )
    .join('')}</div>`;
}

function renderRows(pool, t, options) {
  return pool.groups
    .flatMap((group) =>
      group.worktrees.map((row) => ({
        ...row,
        projectPath: group.projectPath,
        platform: group.platform,
      })),
    )
    .map((row) => {
      const title = options.titleOf(row.projectPath, row.mrNumber);
      const prefix = row.platform === 'gitlab' ? '!' : '#';
      const subject = title
        ? `<span class="worktree-subject">${escapeHtml(title)}</span>`
        : `<span class="worktree-subject tone-none">${escapeHtml(row.projectPath)}</span>`;
      return `<tr class="worktree-row" data-status="${escapeHtml(row.status)}">
  <td class="cell-pr"><span class="mr-number mono">${prefix}${escapeHtml(String(row.mrNumber))}</span>${subject}</td>
  <td><span class="wt-status is-${escapeHtml(row.status)} mono">${escapeHtml(t(`worktree.status.${row.status}`))}</span></td>
  <td class="mono">${escapeHtml(formatBytes(row.sizeBytes))}</td>
  <td class="mono wt-muted">${escapeHtml(formatWriteAge(row.ageSeconds, t))}</td>
  <td class="mono wt-muted" title="${escapeHtml(row.path)}">${escapeHtml(shortPath(row.path))}</td>
</tr>`;
    })
    .join('');
}

function renderTable(pool, t, options) {
  if (pool.totalCount === 0)
    return `<section class="wt-table-card"><div class="queue-empty">${escapeHtml(t('worktree.empty'))}</div></section>`;
  const headers = ['pr', 'status', 'size', 'lastWrite', 'path']
    .map((key) => `<th scope="col">${escapeHtml(t(`worktree.column.${key}`))}</th>`)
    .join('');
  return `<section class="wt-table-card"><div class="table-scroll"><table class="wt-table"><thead><tr>${headers}</tr></thead><tbody>${renderRows(pool, t, options)}</tbody></table></div></section>`;
}

function renderSweepStrip(pool, t, options) {
  const lastSweep = pool.lastSweep
    ? t('worktree.sweep.lastValue', {
        date: new Date(pool.lastSweep.ranAt).toLocaleString(),
        removed: pool.lastSweep.removed,
        failures: pool.lastSweep.failures,
      })
    : t('worktree.lastSweep.never');
  const fact = (labelKey, value) =>
    `<span class="wt-fact"><span class="wt-muted">${escapeHtml(t(labelKey))}</span> ${escapeHtml(value)}</span>`;
  const healthy =
    (pool.degraded ?? []).length === 0
      ? `<span class="wt-fact wt-healthy"><span class="dot dot-ok" aria-hidden="true"></span>${escapeHtml(t('worktree.healthy'))}</span>`
      : '';
  return `<div class="wt-sweep-strip" aria-label="${escapeHtml(t('worktree.sweep.now'))}">
  ${fact('worktree.sweep.last', lastSweep)}
  ${fact('worktree.sweep.next', formatNextSweep(pool.nextSweepAt, options.nowMs, t))}
  ${fact('worktree.retention', t('worktree.retention.value', { days: options.retentionDays }))}
  ${healthy}
</div>`;
}

function renderDegraded(pool, t) {
  const degraded = Array.isArray(pool.degraded) ? pool.degraded : [];
  if (degraded.length === 0) return '';
  const alerts = degraded
    .map(
      (row) =>
        `<div class="degraded-row"><span class="dot dot-error" aria-hidden="true"></span><div class="degraded-text"><strong>#${escapeHtml(String(row.mrNumber))} · ${escapeHtml(row.reasonLabel)}</strong><span>${escapeHtml(row.recommendedAction)}</span></div><button type="button" class="btn" data-action="force-cleanup" data-platform="${escapeHtml(row.platform)}" data-project-path="${escapeHtml(row.projectPath)}" data-mr-number="${escapeHtml(String(row.mrNumber))}">${escapeHtml(t('worktree.forceCleanup'))}</button></div>`,
    )
    .join('');
  return `<section class="card degraded" aria-label="${escapeHtml(t('worktree.degraded', { count: degraded.length }))}"><div class="view-subtitle">${escapeHtml(t('worktree.degraded', { count: degraded.length }))}</div>${alerts}</section>`;
}

/**
 * @param {Record<string, any>} pool view model returned by GET /api/worktrees
 * @param {Translate} t
 * @param {{ nowMs: number, retentionDays: number, titleOf: (projectPath: string, mrNumber: number) => string | null, purgeArmed: boolean }} options
 * @returns {string}
 */
export function renderWorktreeViewHtml(pool, t, options) {
  return `${renderHeader(t, options)}
${renderCounters(pool, t)}
${renderTable(pool, t, options)}
${renderSweepStrip(pool, t, options)}
${renderDegraded(pool, t)}`;
}
