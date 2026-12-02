import type {
  LogLineViewModel,
  LogListViewModel,
  LogsSheetViewModel,
} from '@/frontend/modules/logs/interface-adapters/viewModels/logsSheet.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function logLineView(line: LogLineViewModel): SafeHtml {
  return html`
        <div class="log-entry">
          <span class="log-time">${line.time}</span>
          <span class="${line.levelClassName}">${line.levelLabel}</span>
          <div class="log-message">
            ${line.message}
            ${line.data === null ? '' : html`<div class="log-data">${line.data}</div>`}
          </div>
        </div>
      `;
}

export function logListView(viewModel: LogListViewModel): SafeHtml {
  return viewModel.emptyLabel === null
    ? html`${viewModel.lines.map(logLineView)}`
    : html`<div class="empty-state">${viewModel.emptyLabel}</div>`;
}

export function logsSheetView(viewModel: LogsSheetViewModel): SafeHtml {
  return html`
        <button class="sheet-close" data-action="close-mr-sheet"><i data-lucide="x"></i></button>
        <div class="sheet-mr-header">
          <div>
            <div class="sheet-mr-title"><i data-lucide="scroll-text"></i> ${viewModel.title}${viewModel.alertBadge === null ? '' : html` <span class="section-header badge-count">${viewModel.alertBadge}</span>`}</div>
          </div>
        </div>
        <div class="sheet-logs-body">
          <div class="sheet-logs-content section-content logs">${logListView(viewModel.list)}</div>
        </div>
        <div class="sheet-logs-footer">
          <button class="btn btn-secondary sheet-clear-btn" data-action="clear-logs">
            <i data-lucide="trash-2"></i> ${viewModel.clearLabel}
          </button>
        </div>
      `;
}
