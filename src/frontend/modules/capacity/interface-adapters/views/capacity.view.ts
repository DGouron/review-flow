import type {
  CapacityBadgeViewModel,
  CapacityPopoverItemViewModel,
  CapacityPopoverViewModel,
} from '@/frontend/modules/capacity/interface-adapters/viewModels/capacity.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function capacityBadgeView(viewModel: CapacityBadgeViewModel): SafeHtml {
  return html`<button type="button" id="header-capacity-badge" class="${viewModel.className}" data-action="toggle-capacity" aria-expanded="false" aria-controls="capacity-popover" title="${viewModel.title}"><span class="live-radar" aria-hidden="true"></span><span class="mono"><strong>${viewModel.runningCount}</strong>/${viewModel.totalCapacity} · <span class="header-capacity-queued">${viewModel.queuedCount}</span></span></button>`;
}

function popoverItemView(item: CapacityPopoverItemViewModel): SafeHtml {
  return html`<div class="capacity-popover-item"><div class="capacity-popover-meta"><span class="mono">${item.reference}</span><span class="capacity-popover-project">${item.project}</span></div><div class="capacity-popover-title">${item.title}</div></div>`;
}

export function capacityPopoverView(viewModel: CapacityPopoverViewModel): SafeHtml {
  return html`<div class="popover-title">${viewModel.title}</div><div class="capacity-popover-list">${viewModel.idleLabel === null ? viewModel.items.map(popoverItemView) : html`<div class="capacity-popover-empty">${viewModel.idleLabel}</div>`}</div><div class="capacity-popover-footer mono">${viewModel.summary}</div>`;
}
