/**
 * Dashboard module — Monitoring view (SPEC-234).
 *
 * Turns the GET /api/monitoring snapshot into a view model, then renders the server, ReviewFlow
 * process, host and review session blocks.
 */

import { escapeHtml } from './html.js';
import { formatBytes } from './worktreePanel.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

/**
 * @param {number | null} seconds
 * @param {Translate} t
 * @returns {string}
 */
export function formatDuration(seconds, t) {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days > 0) return t('monitoring.duration.days', { days, hours });
  if (hours > 0)
    return t('monitoring.duration.hours', { hours, minutes: String(minutes).padStart(2, '0') });
  if (minutes > 0) return t('monitoring.duration.minutes', { minutes });
  return t('monitoring.duration.seconds', { seconds: total });
}

/**
 * @param {number | null} percent
 * @param {Translate} t
 * @returns {string}
 */
export function formatCpuPercent(percent, t) {
  if (percent === null) return t('monitoring.measuring');
  return `${percent.toFixed(1)} %`;
}

function secondsBetween(startIso, endIso) {
  if (!startIso) return null;
  const elapsed = Date.parse(endIso) - Date.parse(startIso);
  return Number.isNaN(elapsed) ? null : elapsed / 1000;
}

function buildSessionRow(session, sampledAt, t) {
  const measured = session.memoryBytes !== null;
  const unavailable = t('monitoring.unavailable');
  return {
    worktree: session.worktree,
    duration: formatDuration(secondsBetween(session.startedAt, sampledAt), t),
    processes: measured ? String(session.processCount) : unavailable,
    memory: measured ? formatBytes(session.memoryBytes) : unavailable,
    cpu: measured ? formatCpuPercent(session.cpuPercent, t) : unavailable,
  };
}

function sessionNotice(sessions, t) {
  if (!sessions.available) return t('monitoring.sessions.unavailable');
  if (!sessions.resourcesAvailable) return t('monitoring.sessions.resourcesUnavailable');
  return null;
}

function buildServer(server, t) {
  return {
    tone: server.status === 'degraded' ? 'error' : 'ok',
    status: t(`monitoring.server.status.${server.status}`),
    uptime: formatDuration(server.uptimeSeconds, t),
    version: server.version,
    supervisor: t(`monitoring.supervisor.${server.supervisor.state}`),
    supervisorReason: server.supervisor.reason,
  };
}

function buildProcess(process, t) {
  return {
    pid: process.pid,
    rss: formatBytes(process.memory.rssBytes),
    heapUsed: formatBytes(process.memory.heapUsedBytes),
    heapTotal: formatBytes(process.memory.heapTotalBytes),
    cpu: formatCpuPercent(process.cpuPercent, t),
  };
}

function buildHost(host) {
  const load = host.loadAverage;
  return {
    loadAverage: [load.oneMinute, load.fiveMinutes, load.fifteenMinutes]
      .map((value) => value.toFixed(2))
      .join(' · '),
    freeMemory: formatBytes(host.freeMemoryBytes),
    totalMemory: formatBytes(host.totalMemoryBytes),
  };
}

function clampPercent(used, total) {
  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}

function gaugeTone(percent) {
  if (percent >= 85) return 'danger';
  if (percent >= 65) return 'warn';
  return 'ok';
}

function renderGauge(label, percent, detail) {
  const safePercent = Math.max(0, Math.min(100, Math.round(percent)));
  return `<div class="mon-gauge">
    <div class="mon-row"><span class="mon-label">${escapeHtml(label)}</span><span class="mono">${escapeHtml(detail)}</span></div>
    <div class="mon-track"><span class="mon-fill is-${gaugeTone(safePercent)}" style="width: ${safePercent}%"></span></div>
  </div>`;
}

/**
 * @param {Record<string, any>} snapshot body of GET /api/monitoring
 * @param {Translate} t
 */
export function buildMonitoringViewModel(snapshot, t, options = {}) {
  const { sessions } = snapshot;
  const heapPercent = clampPercent(
    snapshot.process?.memory?.heapUsedBytes,
    snapshot.process?.memory?.heapTotalBytes,
  );
  const hostUsedBytes = Math.max(
    0,
    (snapshot.host?.totalMemoryBytes ?? 0) - (snapshot.host?.freeMemoryBytes ?? 0),
  );
  const hostRamPercent = clampPercent(hostUsedBytes, snapshot.host?.totalMemoryBytes);
  return {
    server: buildServer(snapshot.server, t),
    process: buildProcess(snapshot.process, t),
    host: buildHost(snapshot.host),
    gauges: {
      heapPercent,
      hostRamPercent,
      hostUsed: formatBytes(hostUsedBytes),
    },
    sessions: {
      engineLabel: options.activeEngineLabel ?? null,
      concurrencyLimit: options.concurrencyLimit ?? null,
      notice: sessionNotice(sessions, t),
      rows: sessions.items.map((session) => buildSessionRow(session, snapshot.sampledAt, t)),
    },
  };
}

function metricCell(label, valueHtml, options = {}) {
  const titleAttribute = options.title ? ` title="${escapeHtml(options.title)}"` : '';
  const wideClass = options.wide ? ' is-wide' : '';
  return `<div class="mon-cell${wideClass}"${titleAttribute}><div class="mon-label">${escapeHtml(label)}</div><div class="mon-cell-value mono">${valueHtml}</div></div>`;
}

function card(title, metaHtml, bodyHtml) {
  return `<section class="mon-card" aria-label="${escapeHtml(title)}"><div class="mon-card-head"><span>${escapeHtml(title)}</span>${metaHtml}</div>${bodyHtml}</section>`;
}

function renderServer(server, t) {
  const status = `<span class="mon-status tone-${server.tone} mono"><span class="dot dot-${server.tone}" aria-hidden="true"></span>${escapeHtml(server.status)}</span>`;
  const supervisor = server.supervisorReason
    ? `${escapeHtml(server.supervisor)} · ${escapeHtml(server.supervisorReason)}`
    : escapeHtml(server.supervisor);
  return card(
    t('monitoring.server.title'),
    status,
    `<div class="mon-grid">${[
      metricCell(t('monitoring.server.uptime'), escapeHtml(server.uptime)),
      metricCell(t('monitoring.server.version'), escapeHtml(server.version)),
      metricCell(t('monitoring.server.supervisor'), supervisor, {
        title: server.supervisorReason,
        wide: true,
      }),
    ].join('')}</div>`,
  );
}

function renderProcess(process, t, gauges) {
  return card(
    t('monitoring.process.title'),
    `<span class="mon-card-meta mono">PID ${escapeHtml(String(process.pid))}</span>`,
    `<div class="mon-stack">
      ${renderGauge(t('monitoring.process.heapUsed'), gauges.heapPercent, `${process.heapUsed} / ${process.heapTotal}`)}
      <div class="mon-row"><span class="mon-label">${escapeHtml(t('monitoring.process.rss'))}</span><span class="mono">${escapeHtml(process.rss)}</span></div>
      <div class="mon-row mon-row-cpu"><span class="mon-label">${escapeHtml(t('monitoring.cpu'))}</span><strong class="mono">${escapeHtml(process.cpu)}</strong></div>
    </div>`,
  );
}

function renderHost(host, t, gauges) {
  const ramDetail = t('monitoring.host.ramDetail', {
    free: host.freeMemory,
    total: host.totalMemory,
  });
  return card(
    t('monitoring.host.title'),
    '',
    `<div class="mon-stack">
      ${renderGauge('RAM', gauges.hostRamPercent, ramDetail)}
      ${metricCell(t('monitoring.host.loadAverage'), escapeHtml(host.loadAverage))}
    </div>`,
  );
}

function renderSessionTable(rows, t) {
  if (rows.length === 0)
    return `<div class="queue-empty">${escapeHtml(t('monitoring.sessions.empty'))}</div>`;
  const headers = ['worktree', 'duration', 'processes', 'memory', 'cpu']
    .map((key) => `<th scope="col">${escapeHtml(t(`monitoring.column.${key}`))}</th>`)
    .join('');
  const body = rows
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.worktree)}</td><td>${escapeHtml(row.duration)}</td><td>${escapeHtml(row.processes)}</td><td>${escapeHtml(row.memory)}</td><td class="mon-cpu">${escapeHtml(row.cpu)}</td></tr>`,
    )
    .join('');
  return `<div class="table-scroll"><table class="mon-table"><thead><tr>${headers}</tr></thead><tbody class="mono">${body}</tbody></table></div>`;
}

function sessionsTitle(sessions, t) {
  const details = [String(sessions.rows.length), sessions.engineLabel].filter(Boolean).join(' · ');
  return `${t('monitoring.sessions.title')} (${details})`;
}

function renderSessions(sessions, t) {
  const notice = sessions.notice
    ? `<p class="mon-notice"><span class="dot dot-warn" aria-hidden="true"></span> ${escapeHtml(sessions.notice)}</p>`
    : '';
  const liveDot =
    sessions.rows.length > 0 ? '<span class="mon-live-dot" aria-hidden="true"></span>' : '';
  const limit =
    sessions.concurrencyLimit === null
      ? ''
      : `<span class="mon-card-meta mono">${escapeHtml(t('monitoring.sessions.concurrencyLimit', { limit: sessions.concurrencyLimit }))}</span>`;
  return `<section class="mon-sessions" aria-label="${escapeHtml(t('monitoring.sessions.title'))}"><div class="mon-sessions-head"><span class="mon-sessions-title">${liveDot}${escapeHtml(sessionsTitle(sessions, t))}</span>${limit}</div>${notice}${renderSessionTable(sessions.rows, t)}</section>`;
}

/**
 * @param {ReturnType<typeof buildMonitoringViewModel>} viewModel
 * @param {Translate} t
 * @returns {string}
 */
export function renderMonitoringViewHtml(viewModel, t) {
  return `<div class="mon-cards">
${renderServer(viewModel.server, t)}
${renderProcess(viewModel.process, t, viewModel.gauges)}
${renderHost(viewModel.host, t, viewModel.gauges)}
</div>
${renderSessions(viewModel.sessions, t)}`;
}

/**
 * @param {string} message loading or offline message, already translated
 * @returns {string}
 */
export function renderMonitoringStatusHtml(message) {
  return `<div class="queue-empty">${escapeHtml(message)}</div>`;
}
