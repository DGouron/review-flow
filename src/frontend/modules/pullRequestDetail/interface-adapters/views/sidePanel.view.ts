import type { PanelTabViewModel } from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/sidePanel.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function tabView(tab: PanelTabViewModel): SafeHtml {
  return html`<button type="button" role="tab" class="segment${tab.isActive ? ' is-active' : ''}" data-action="panel-tab" data-tab="${tab.tab}" aria-selected="${tab.isActive ? 'true' : 'false'}"${tab.isDisabled ? html` disabled` : ''}>${tab.label}</button>`;
}

/** `#panel-tabs` (legacy `renderPanelTabsHtml`). */
export function panelTabsView(tabs: readonly PanelTabViewModel[]): SafeHtml {
  return html`${tabs.map(tabView)}`;
}
