import type {
  ConcentrationBannerViewModel,
  GradeCellViewModel,
  QueueBulkBarViewModel,
  QueueContextViewModel,
  QueueHeadViewModel,
  QueuePaginationViewModel,
  QueueRowViewModel,
  QueueTableViewModel,
  QueueToolbarViewModel,
  RowActionViewModel,
  SelectOptionViewModel,
  WaitCellViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/reviewQueue.viewModel.js';
import { iconView } from '@/frontend/modules/reviewQueue/interface-adapters/views/queueIcon.view.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

/** The empty slots `#review-queue` is patched through (legacy `renderReviewQueue`). */
export function queueSlotsView(): SafeHtml {
  return html`<div id="queue-tabs-slot"></div><div id="queue-context-slot"></div><div id="queue-toolbar-slot"></div><div id="queue-concentration-slot"></div><div id="queue-table-slot"></div><div id="queue-pagination-slot"></div><div id="queue-bulk-slot"></div>`;
}

export function queueHeadView(viewModel: QueueHeadViewModel): SafeHtml {
  const tabs = viewModel.tabs.map(
    (tab) =>
      html`<button type="button" class="queue-tab${tab.isActive ? ' is-active' : ''}" data-action="lane" data-lane="${tab.lane}" aria-current="${tab.isActive ? 'page' : 'false'}"><span class="queue-tab-label">${tab.label}</span><span class="queue-tab-actor">${tab.actor}</span><span class="count">${tab.count}</span></button>`,
  );
  const toggle = viewModel.breachToggle;
  return html`<div class="queue-head"><nav class="queue-tabs" aria-label="${viewModel.lanesLabel}">${tabs}</nav><button type="button" class="${toggle.className}" data-action="toggle-sla-breach" aria-pressed="${toggle.isPressed ? 'true' : 'false'}" aria-label="${toggle.ariaLabel}">${iconView('flame')}<span class="mono">${toggle.label}</span></button></div>`;
}

export function queueContextView(viewModel: QueueContextViewModel): SafeHtml {
  const nudge = viewModel.nudgeAll
    ? html`<button type="button" class="btn${viewModel.nudgeAll.isArmed ? ' btn-primary' : ''}" data-action="nudge-all">${viewModel.nudgeAll.label}</button>`
    : '';
  return html`<div class="queue-context"><span class="queue-context-text"><strong>${viewModel.laneName}</strong> (${viewModel.laneActor}) — ${viewModel.description}</span><span class="queue-context-sla mono">${viewModel.slaTarget}</span>${nudge}</div>`;
}

function optionsView(options: readonly SelectOptionViewModel[]): SafeHtml[] {
  return options.map(
    (option) =>
      html`<option value="${option.value}"${option.isSelected ? html` selected` : ''}>${option.label}</option>`,
  );
}

export function queueToolbarView(viewModel: QueueToolbarViewModel): SafeHtml {
  return html`<div class="queue-toolbar">
    <div class="queue-search-wrap">
      ${iconView('search')}
      <input id="queue-search-input" name="queueSearch" type="search" class="queue-search-input" data-action="queue-search" value="${viewModel.searchQuery}" placeholder="${viewModel.searchPlaceholder}" aria-label="${viewModel.searchLabel}" autocomplete="off">
      <kbd class="queue-search-kbd" aria-hidden="true">/</kbd>
    </div>
    <label class="queue-toolbar-select-wrap" for="queue-author-select">
      <span class="visually-hidden">${viewModel.authorLabel}</span>
      <select id="queue-author-select" name="queueAuthor" class="queue-toolbar-select" data-action="queue-author" aria-label="${viewModel.authorLabel}">${optionsView(viewModel.authorOptions)}</select>
    </label>
    <label class="queue-toolbar-select-wrap" for="queue-sort-select">
      <span class="visually-hidden">${viewModel.sortLabel}</span>
      <select id="queue-sort-select" name="queueSort" class="queue-sort-select" data-action="queue-sort" aria-label="${viewModel.sortLabel}">${optionsView(viewModel.sortOptions)}</select>
    </label>
    <div class="grow"></div>
    <button type="button" class="btn queue-density-toggle" data-action="queue-density" data-density="${viewModel.density}" aria-pressed="${viewModel.density === 'comfortable' ? 'true' : 'false'}" title="${viewModel.densityTitle}">${iconView('list')}${viewModel.densityLabel}</button>
    <button type="button" class="btn btn-icon" data-action="sync-threads" aria-label="${viewModel.syncLabel}" title="${viewModel.syncLabel}">${iconView('refresh-cw')}</button>
  </div>`;
}

export function queueBannersView(banners: readonly ConcentrationBannerViewModel[]): SafeHtml {
  return html`${banners.map(
    (banner) => html`<div class="queue-concentration-banner" data-author="${banner.author}">
        <span class="queue-concentration-text">${banner.summary}</span>
        <div class="queue-concentration-actions">
          <button type="button" class="btn btn-ghost" data-action="author" data-author="${banner.author}">${banner.filterLabel}</button>
          <button type="button" class="btn" data-action="park-author" data-author="${banner.author}">${banner.parkLabel}</button>
          <button type="button" class="btn btn-ghost" data-action="open-close-dormant" data-author="${banner.author}">${banner.closeLabel}</button>
        </div>
      </div>`,
  )}`;
}

function gradeView(grade: GradeCellViewModel): SafeHtml {
  if (grade.kind === 'review') {
    return html`<span class="grade grade-running" title="${grade.title}">${iconView('loader-circle', grade.isRunning ? 'spinning' : '')}</span>`;
  }
  return html`<span class="grade grade-${grade.grade}" title="${grade.title}">${grade.text}</span>`;
}

function waitView(wait: WaitCellViewModel): SafeHtml {
  if (wait.kind === 'review') {
    return html`<span class="queue-running mono${wait.isRunning ? ' is-running' : ''}"><span class="dot dot-live" aria-hidden="true"></span>${wait.text}</span>`;
  }
  if (wait.kind === 'excluded') {
    return html`<span class="queue-sla-excluded mono">${wait.text}</span>`;
  }
  return html`<span class="sla-indicator sla-${wait.state}" data-sla-state="${wait.state}" title="${wait.title}">${iconView(wait.isBreach ? 'flame' : 'clock')}<span class="sla-indicator-label mono">${wait.label}</span><span class="sla-bar" aria-hidden="true"><span class="sla-bar-fill" style="width:${wait.widthPercent}%"></span></span></span>`;
}

function actionView(action: RowActionViewModel): SafeHtml {
  switch (action.kind) {
    case 'approve':
      return html`<a class="btn btn-primary" href="${action.href}" target="_blank" rel="noopener noreferrer" data-action="approve" title="${action.title}">${action.label}</a>`;
    case 'followup':
      return html`<button type="button" class="btn" data-action="followup" data-mr-id="${action.mrId}">${action.label}</button>`;
    case 'pending':
      return html`<button type="button" class="btn btn-confirm" data-action="confirm-pending" data-pending-id="${action.pendingId}">${action.confirmLabel}</button><button type="button" class="btn btn-icon" data-action="dismiss-pending" data-pending-id="${action.pendingId}" aria-label="${action.dismissLabel}" title="${action.dismissLabel}">${iconView('x')}</button>`;
    case 'force':
      return html`<button type="button" class="btn btn-force" data-action="force-launch" data-mr-id="${action.mrId}">${action.label}</button>`;
    case 'review': {
      const tribunal = action.tribunalLabel
        ? html`<button type="button" class="btn btn-tribunal" data-action="open-tribunal" data-job-id="${action.jobId}" data-mr-number="${action.mrNumber}"><span class="dot dot-live" aria-hidden="true"></span>${action.tribunalLabel}</button>`
        : '';
      return html`${tribunal}<button type="button" class="btn btn-cancel" data-action="cancel" data-job-id="${action.jobId}" data-mr-number="${action.mrNumber}">${action.cancelLabel}</button>`;
    }
    case 'unpark':
      return html`<button type="button" class="btn" data-action="unpark" data-mr-id="${action.mrId}">${action.label}</button>`;
    case 'nudge':
      return html`<button type="button" class="btn${action.isArmed ? ' btn-primary' : ''}" data-action="nudge" data-mr-id="${action.mrId}">${action.label}</button><button type="button" class="btn" data-action="park" data-mr-id="${action.mrId}">${action.parkLabel}</button>`;
  }
}

function rowView(row: QueueRowViewModel): SafeHtml {
  const checkbox = row.checkbox
    ? html`<input type="checkbox" class="queue-row-checkbox" data-action="toggle-select" data-mr-id="${row.id}" aria-label="${row.checkbox.label}"${row.checkbox.isChecked ? html` checked` : ''}>`
    : '';
  const breaking = row.breakingTitle
    ? html`<span class="chip chip-danger mono" title="${row.breakingTitle}">!</span>`
    : '';
  const scope = row.scope ? html`<span class="chip chip-mono">${row.scope}</span>` : '';
  const author = row.author
    ? html`<span class="queue-author" title="${row.author.label}">@${row.author.username}</span>`
    : '';
  const threads = row.threads
    ? html`<span class="queue-threads mono tone-${row.threads.tone}">${row.threads.text}</span>`
    : '';
  const explain = row.explain
    ? html`<button type="button" class="btn btn-ask" data-action="explain" data-mr-id="${row.id}" aria-label="${row.explain.ariaLabel}"${row.explain.isBusy ? html` aria-busy="true"` : ''}>${row.explain.isBusy ? iconView('loader-circle', 'spinning') : iconView('circle-help')}${row.explain.label}</button>`
    : '';
  return html`<tr class="${row.className}" data-mr-id="${row.id}">
    <td class="queue-col-select">${checkbox}</td>
    <td class="queue-col-grade">${gradeView(row.grade)}</td>
    <td class="queue-col-pr"><div class="queue-cell-identity"><button type="button" class="queue-row-title" data-action="select" data-mr-id="${row.id}"><span class="mr-number mono">${row.number}</span><span class="queue-row-subject">${row.subject}</span></button>${breaking}${scope}${author}<span class="queue-reason tone-${row.reason.tone}">· ${row.reason.text}</span></div></td>
    <td class="queue-col-sla"><div class="queue-cell-sla">${threads}${waitView(row.wait)}</div></td>
    <td class="queue-col-actions"><div class="queue-row-side">${actionView(row.action)}${explain}<a class="btn btn-icon" href="${row.url}" target="_blank" rel="noopener noreferrer" aria-label="${row.openLabel}" title="${row.openLabel}">${iconView('external-link')}</a></div></td>
  </tr>`;
}

export function queueTableView(viewModel: QueueTableViewModel): SafeHtml {
  if (viewModel.emptyText !== null) {
    return html`<div class="queue-table-wrap"><table class="queue-table" data-density="${viewModel.density}"><tbody><tr><td colspan="5" class="queue-empty">${viewModel.emptyText}</td></tr></tbody></table></div>`;
  }
  const selectAll = viewModel.selectAll
    ? html`<input type="checkbox" class="queue-row-checkbox" data-action="toggle-select-page" aria-label="${viewModel.selectAll.label}"${viewModel.selectAll.isChecked ? html` checked` : ''}>`
    : '';
  const headers = viewModel.headers;
  return html`<div class="queue-table-wrap"><table class="queue-table" data-density="${viewModel.density}">
    <thead>
      <tr>
        <th class="queue-col-select">${selectAll}</th>
        <th class="queue-col-grade">${headers.grade}</th>
        <th class="queue-col-pr">${headers.pullRequest}</th>
        <th class="queue-col-sla">${headers.threadsSla} (<span class="mono">${headers.slaHours}</span>)</th>
        <th class="queue-col-actions">${headers.actions}</th>
      </tr>
    </thead>
    <tbody>${viewModel.rows.map(rowView)}</tbody>
  </table></div>`;
}

export function queuePaginationView(viewModel: QueuePaginationViewModel): SafeHtml {
  const hints = viewModel.hints.map(
    (hint) =>
      html`<span>${hint.keys.map((key, index) => html`${index > 0 ? '/' : ''}<kbd>${key}</kbd>`)} ${hint.label}</span>`,
  );
  return html`<div class="queue-pagination">
    <div class="queue-pagination-left">
      <span class="queue-pagination-range mono">${viewModel.rangeText}</span>
      <div class="queue-pagination-controls">
        <button type="button" class="queue-page-button" data-action="page-prev" aria-label="${viewModel.previousLabel}"${viewModel.isPreviousDisabled ? html` disabled` : ''}>←</button>
        <span class="queue-pagination-page mono">${viewModel.pageText}</span>
        <button type="button" class="queue-page-button" data-action="page-next" aria-label="${viewModel.nextLabel}"${viewModel.isNextDisabled ? html` disabled` : ''}>→</button>
      </div>
    </div>
    <div class="queue-pagination-hints mono" aria-hidden="true">${hints}</div>
  </div>`;
}

export function queueBulkBarView(viewModel: QueueBulkBarViewModel | null): SafeHtml {
  if (viewModel === null) return html``;
  const actions = viewModel.actions.map(
    (action) =>
      html`<button type="button" class="${action.className}" data-action="${action.action}">${action.label}</button>`,
  );
  return html`<div class="queue-bulk-bar queue-bulk-bar--floating" role="region" aria-live="polite"><span class="queue-bulk-count mono">${viewModel.countText}</span><span class="queue-bulk-separator" aria-hidden="true"></span><div class="queue-bulk-actions">${actions}<button type="button" class="btn btn-ghost" data-action="clear-selection">${viewModel.clearLabel}</button></div></div>`;
}
