import type {
  BudgetTileViewModel,
  TokenUsageRowViewModel,
  TokenUsageTileViewModel,
} from '@/frontend/modules/economics/interface-adapters/viewModels/economics.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function tokenUsageRowView(row: TokenUsageRowViewModel, extraClass = ''): SafeHtml {
  return html`<div class="token-usage-model-row${extraClass}">
      <span class="token-usage-model-name">${row.name}</span>
      <span class="token-usage-model-count">${row.count}</span>
      <span class="token-usage-model-cost">${row.cost}</span>
      ${row.share === null ? null : html`<span class="token-usage-model-share">${row.share}</span>`}
    </div>`;
}

function providersView(rows: readonly TokenUsageRowViewModel[] | null): SafeHtml | null {
  if (rows === null) return null;
  return html`<div class="token-usage-models token-usage-providers">${rows.map((row) => tokenUsageRowView(row, ' token-usage-provider-row'))}</div>`;
}

export function tokenUsageTileView(viewModel: TokenUsageTileViewModel): SafeHtml {
  switch (viewModel.kind) {
    case 'failed':
      return html`<div class="empty-state">${viewModel.message}</div>`;
    case 'empty':
      return html`<div class="token-usage-tile token-usage-tile--empty">
        <div class="token-usage-header">${viewModel.header}</div>
        <div class="token-usage-empty">${viewModel.message}</div>
      </div>`;
    case 'summary':
      return html`<div class="token-usage-tile">
      <div class="token-usage-header">${viewModel.header}</div>
      <div class="token-usage-total">
        <span class="token-usage-cost">${viewModel.totalCost}</span>
        <span class="token-usage-meta">${viewModel.meta}</span>
      </div>
      ${providersView(viewModel.providers)}
      <div class="token-usage-models">
        ${viewModel.jobTypes.map((row) => tokenUsageRowView(row))}
      </div>
      ${viewModel.median === null ? null : html`<div class="token-usage-meta">${viewModel.median}</div>`}
      <div class="token-usage-models">
        ${viewModel.models.map((row) => tokenUsageRowView(row))}
      </div>
    </div>`;
  }
}

export function budgetTileView(viewModel: BudgetTileViewModel): SafeHtml {
  if (viewModel.kind === 'failed') {
    return html`<div class="empty-state">${viewModel.message}</div>`;
  }
  return html`<div class="budget-tile">
      ${viewModel.exceededBadge === null ? null : html`<div class="budget-tile-header"><span class="budget-tile-badge budget-tile-badge--exceeded">${viewModel.exceededBadge}</span></div>`}
      <div class="budget-tile-figures">
        <span class="budget-tile-consumed">${viewModel.consumed}</span>
        <span class="budget-tile-separator">/</span>
        <span class="budget-tile-limit">${viewModel.limit}</span>
        <span class="budget-tile-percent">${viewModel.percent}</span>
      </div>
      <div class="budget-gauge">
        <div class="${viewModel.gaugeClassName}" style="${viewModel.gaugeStyle}"></div>
      </div>
      <div class="budget-tile-remaining">${viewModel.remaining}</div>
    </div>`;
}
