import type {
  ConfigInfoViewModel,
  ConfigStatusViewModel,
  ProjectTabViewModel,
} from '@/frontend/modules/projectSelection/interface-adapters/viewModels/projectSelection.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function tabCountsView(tab: ProjectTabViewModel): SafeHtml {
  if (!tab.sla) return html``;
  return html`<span class="dashboard-tab-counts"><span class="dashboard-tab-count mono">${tab.sla.activeCount}</span><span class="${tab.sla.breachClassName}" data-sla-breach-count="${tab.sla.breachCount}">${tab.sla.breachCount}</span></span>`;
}

function tabView(tab: ProjectTabViewModel): SafeHtml {
  return html`<button type="button" class="${tab.className}" data-action="select-project-tab" data-tab-id="${tab.id}" data-enabled="${tab.enabled}" role="tab" aria-selected="${tab.ariaSelected}">${tab.label}${tabCountsView(tab)}</button>`;
}

export function projectTabsView(tabs: readonly ProjectTabViewModel[]): SafeHtml {
  return html`<nav class="dashboard-tab-bar" role="tablist">${tabs.map(tabView)}</nav>`;
}

export function configStatusView(viewModel: ConfigStatusViewModel): SafeHtml {
  return html`${viewModel.withErrorIcon ? html`<i data-lucide="x-circle"></i> ` : ''}${viewModel.text}`;
}

export function configInfoView(viewModel: ConfigInfoViewModel): SafeHtml {
  return html`<span>${viewModel.platformLabel}</span><span>${viewModel.engineCaption}: <strong>${viewModel.engineLabel}</strong></span><span class="config-info-skills">skills: ${viewModel.skills}</span>`;
}
