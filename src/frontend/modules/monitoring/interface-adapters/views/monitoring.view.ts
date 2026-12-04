import type {
  GaugeViewModel,
  HostCardViewModel,
  MetricCellViewModel,
  MonitoringSectionViewModel,
  ProcessCardViewModel,
  ServerCardViewModel,
  SessionRowViewModel,
  SessionTableViewModel,
  SessionsViewModel,
} from '@/frontend/modules/monitoring/interface-adapters/viewModels/monitoring.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function statusView(message: string): SafeHtml {
  return html`<div class="queue-empty">${message}</div>`;
}

function cellView(cell: MetricCellViewModel): SafeHtml {
  const title = cell.title === null ? '' : html` title="${cell.title}"`;
  return html`<div class="${cell.className}"${title}><div class="mon-label">${cell.label}</div><div class="mon-cell-value mono">${cell.value}</div></div>`;
}

function gaugeView(gauge: GaugeViewModel): SafeHtml {
  return html`<div class="mon-gauge">
    <div class="mon-row"><span class="mon-label">${gauge.label}</span><span class="mono">${gauge.detail}</span></div>
    <div class="mon-track"><span class="${gauge.fillClassName}" style="width: ${gauge.widthPercent}%"></span></div>
  </div>`;
}

function cardView(title: string, meta: SafeHtml | string, body: SafeHtml): SafeHtml {
  return html`<section class="mon-card" aria-label="${title}"><div class="mon-card-head"><span>${title}</span>${meta}</div>${body}</section>`;
}

function serverView(server: ServerCardViewModel): SafeHtml {
  return cardView(
    server.title,
    html`<span class="${server.statusClassName}"><span class="${server.dotClassName}" aria-hidden="true"></span>${server.statusLabel}</span>`,
    html`<div class="mon-grid">${server.cells.map(cellView)}</div>`,
  );
}

function processView(process: ProcessCardViewModel): SafeHtml {
  return cardView(
    process.title,
    html`<span class="mon-card-meta mono">${process.pidLabel}</span>`,
    html`<div class="mon-stack">
      ${gaugeView(process.heapGauge)}
      <div class="mon-row"><span class="mon-label">${process.residentMemoryLabel}</span><span class="mono">${process.residentMemory}</span></div>
      <div class="mon-row mon-row-cpu"><span class="mon-label">${process.cpuLabel}</span><strong class="mono">${process.cpu}</strong></div>
    </div>`,
  );
}

function hostView(host: HostCardViewModel): SafeHtml {
  return cardView(
    host.title,
    '',
    html`<div class="mon-stack">
      ${gaugeView(host.ramGauge)}
      ${cellView(host.loadAverage)}
    </div>`,
  );
}

function sessionRowView(row: SessionRowViewModel): SafeHtml {
  return html`<tr><td>${row.worktree}</td><td>${row.duration}</td><td>${row.processes}</td><td>${row.memory}</td><td class="mon-cpu">${row.cpu}</td></tr>`;
}

function sessionTableView(table: SessionTableViewModel): SafeHtml {
  switch (table.kind) {
    case 'empty':
      return statusView(table.message);
    case 'rows':
      return html`<div class="table-scroll"><table class="mon-table"><thead><tr>${table.headers.map(
        (header) => html`<th scope="col">${header}</th>`,
      )}</tr></thead><tbody class="mono">${table.rows.map(sessionRowView)}</tbody></table></div>`;
    default: {
      const exhaustive: never = table;
      return exhaustive;
    }
  }
}

function sessionsView(sessions: SessionsViewModel): SafeHtml {
  const liveDot = sessions.isLive
    ? html`<span class="mon-live-dot" aria-hidden="true"></span>`
    : '';
  const limit =
    sessions.concurrencyLabel === null
      ? ''
      : html`<span class="mon-card-meta mono">${sessions.concurrencyLabel}</span>`;
  const notice =
    sessions.notice === null
      ? ''
      : html`<p class="mon-notice"><span class="dot dot-warn" aria-hidden="true"></span> ${sessions.notice}</p>`;
  return html`<section class="mon-sessions" aria-label="${sessions.ariaLabel}"><div class="mon-sessions-head"><span class="mon-sessions-title">${liveDot}${sessions.title}</span>${limit}</div>${notice}${sessionTableView(sessions.table)}</section>`;
}

/** Legacy `renderMonitoringViewHtml` / `renderMonitoringStatusHtml`, rendered into `#monitoring-section`. */
export function monitoringView(viewModel: MonitoringSectionViewModel): SafeHtml {
  switch (viewModel.kind) {
    case 'status':
      return statusView(viewModel.message);
    case 'snapshot': {
      const offline = viewModel.offlineMessage === null ? '' : statusView(viewModel.offlineMessage);
      return html`${offline}<div class="mon-cards">
${serverView(viewModel.server)}
${processView(viewModel.process)}
${hostView(viewModel.host)}
</div>
${sessionsView(viewModel.sessions)}`;
    }
    default: {
      const exhaustive: never = viewModel;
      return exhaustive;
    }
  }
}
