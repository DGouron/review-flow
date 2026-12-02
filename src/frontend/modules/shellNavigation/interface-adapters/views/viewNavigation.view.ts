import type {
  ViewNavigationButtonViewModel,
  ViewNavigationViewModel,
} from '@/frontend/modules/shellNavigation/interface-adapters/viewModels/viewNavigation.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function badgeView(button: ViewNavigationButtonViewModel): SafeHtml {
  if (button.count !== null) return html`<span class="count">${button.count}</span>`;
  return button.isLive ? html`<span class="nav-live-pill mono">LIVE</span>` : html``;
}

function buttonView(button: ViewNavigationButtonViewModel): SafeHtml {
  return html`<button type="button" class="${button.className}" data-action="view" data-view="${button.view}" aria-current="${button.ariaCurrent}">${button.isLive ? html`<span class="dot dot-live tribunal-live-dot" aria-hidden="true"></span>` : ''}${button.label}${badgeView(button)}</button>`;
}

export function viewNavigationView(viewModel: ViewNavigationViewModel): SafeHtml {
  return html`${viewModel.buttons.map(buttonView)}`;
}
