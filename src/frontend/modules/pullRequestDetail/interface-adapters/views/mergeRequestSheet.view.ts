import type {
  MergeRequestSheetViewModel,
  SheetHistoryViewModel,
  SheetOutcomeViewModel,
  SheetStatViewModel,
  TokenUsageViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/mergeRequestSheet.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function lucide(name: string): SafeHtml {
  return html`<i data-lucide="${name}"></i>`;
}

function statCardView(stat: SheetStatViewModel): SafeHtml {
  const detail =
    stat.detail === null ? '' : html`<div class="sheet-stat-detail">${stat.detail}</div>`;
  return html`<div class="sheet-stat-card ${stat.cardClass}">
        <div class="sheet-stat-label">${lucide(stat.icon)} ${stat.label}</div>
        <div class="sheet-stat-value">${stat.value}</div>${detail}
      </div>`;
}

function outcomeView(outcome: SheetOutcomeViewModel | null): SafeHtml {
  if (outcome === null) return html`-`;
  return html`${outcome.grade}<span class="sheet-stat-unit">${outcome.verdict}</span>`;
}

function historyView(history: SheetHistoryViewModel): SafeHtml {
  if (history.kind === 'empty') {
    return html`<div class="empty-state" style="font-size: 0.8rem;">${history.text}</div>`;
  }
  const rows = history.rows.map(
    (row) => html`<tr>
      <td><span class="sheet-event-type ${row.typeClass}">${lucide(row.typeIcon)} ${row.typeLabel}</span></td>
      <td>${row.date}</td>
      <td>${row.score === null ? '-' : html`<span class="sheet-event-score">${row.score.grade} · ${row.score.verdict}</span>`}</td>
      <td>${row.isBlocking ? html`<span class="sheet-event-blocking">${row.blocking}</span>` : '0'}</td>
    </tr>`,
  );
  return html`<table class="sheet-history-table">
        <thead><tr>${history.headers.map((header) => html`<th>${header}</th>`)}</tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
}

function tableRowView(cells: readonly string[]): SafeHtml {
  return html`<tr>${cells.map((cell) => html`<td>${cell}</td>`)}</tr>`;
}

/** `#sheet-token-usage` (legacy `renderMergeRequestTokenUsage`). */
export function tokenUsageView(usage: TokenUsageViewModel): SafeHtml {
  if (usage.kind === 'message') {
    return html`<div class="empty-state" style="font-size: 0.8rem;">${usage.text}</div>`;
  }
  const signals =
    usage.signals.length === 0
      ? ''
      : html`<ul class="token-usage-signals">${usage.signals.map((signal) => html`<li>${signal}</li>`)}</ul>`;
  return html`<div class="token-usage-table-wrap">
      <table class="sheet-history-table token-usage-table">
        <thead><tr>${usage.headers.map((header) => html`<th>${header}</th>`)}</tr></thead>
        <tbody>${usage.rows.map(tableRowView)}</tbody>
        <tfoot>${tableRowView(usage.total)}</tfoot>
      </table>
    </div>
    ${signals}`;
}

/** `#mr-sheet-content` (legacy `renderMrSheetContent`). */
export function mergeRequestSheetView(sheet: MergeRequestSheetViewModel): SafeHtml {
  const assignee = sheet.assignee
    ? html`<div class="sheet-mr-assignee">
          <div class="mr-avatar" style="width:22px;height:22px;font-size:0.65rem;" title="${sheet.assignee.name}">${sheet.assignee.initial}</div>
          ${sheet.assignee.name}
        </div>`
    : '';
  const approve =
    sheet.approveLabel === null
      ? ''
      : html`<button class="btn-action approve" data-action="sheet-approve" data-mr-id="${sheet.mrId}">${lucide('check-circle')} ${sheet.approveLabel}</button>`;
  return html`
    <button class="sheet-close" data-action="close-mr-sheet" aria-label="${sheet.closeLabel}">
      ${lucide('x')}
    </button>

    <div class="sheet-mr-header">
      <div>
        <div class="sheet-mr-number">${sheet.reference}</div>
        <div class="sheet-mr-title">${sheet.title}</div>
        ${assignee}
      </div>
    </div>

    <div class="sheet-stats-grid">
      <div class="sheet-stat-card score">
        <div class="sheet-stat-label">${lucide('star')} ${sheet.qualityLabel}</div>
        <div class="sheet-stat-value">${outcomeView(sheet.outcome)}</div>
        <div class="sheet-stat-detail">${sheet.target}</div>
      </div>
      ${sheet.keyStats.map(statCardView)}
    </div>
    <div class="sheet-stats-grid" style="margin-top: 0.5rem">
      ${sheet.diffStats.map(statCardView)}
    </div>

    <div class="sheet-section">
      <div class="sheet-section-title">${lucide('coins')} ${sheet.tokenUsageTitle}</div>
      <div id="sheet-token-usage"><div class="empty-state" style="font-size: 0.8rem;">${sheet.tokenUsageLoading}</div></div>
    </div>

    <div class="sheet-section">
      <div class="sheet-section-title">${lucide('trending-up')} ${sheet.scoreTimelineTitle}</div>
      <div class="sheet-canvas-wrap">
        <canvas id="sheet-score-canvas" width="460" height="180"></canvas>
      </div>
    </div>

    <div class="sheet-section">
      <div class="sheet-section-title">${lucide('pie-chart')} ${sheet.issuesBreakdownTitle}</div>
      <div class="sheet-canvas-wrap">
        <canvas id="sheet-issues-canvas" width="460" height="120"></canvas>
      </div>
    </div>

    <div class="sheet-section">
      <div class="sheet-section-title">${lucide('history')} ${sheet.reviewHistoryTitle}</div>
      ${historyView(sheet.history)}
    </div>

    <div class="sheet-section">
      <div class="sheet-section-title">${lucide('info')} ${sheet.detailsTitle}</div>
      <div class="sheet-details-grid">
        ${sheet.details.map(
          (detail) => html`<div class="sheet-detail-row">
          <span class="sheet-detail-label">${lucide(detail.icon)} ${detail.label}</span>
          <span class="sheet-detail-value">${detail.value}</span>
        </div>`,
        )}
      </div>
    </div>

    <div class="sheet-footer">
      <div class="sheet-footer-actions">
        <button class="btn-action" data-action="sheet-followup" data-mr-id="${sheet.mrId}">${lucide('refresh-cw')} ${sheet.followupLabel}</button>
        ${approve}
        <a href="${sheet.url}" target="_blank" rel="noopener noreferrer" class="btn-action open" data-action="sheet-open">${lucide('external-link')} ${sheet.openLabel}</a>
      </div>
    </div>
  `;
}
