import type { ServerStatusViewModel } from '@/frontend/modules/serverStatus/interface-adapters/viewModels/serverStatus.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function serverStatusView(viewModel: ServerStatusViewModel): SafeHtml {
  return html`<section class="card server-status" data-tone="${viewModel.tone}">
  <strong class="server-status-headline">${viewModel.headline}</strong>
  ${viewModel.details.map((detail) => html`<span class="server-status-detail">${detail}</span>`)}
  <button type="button" class="btn" data-action="refresh-server-status">${viewModel.refreshLabel}</button>
</section>`;
}
