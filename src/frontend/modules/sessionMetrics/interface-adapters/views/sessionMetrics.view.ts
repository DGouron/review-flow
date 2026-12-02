import type { SessionMetricsViewModel } from '@/frontend/modules/sessionMetrics/interface-adapters/viewModels/sessionMetrics.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function sessionMetricsView(viewModel: SessionMetricsViewModel): SafeHtml {
  return html`${viewModel.sessionLabel}: <strong class="tone-ok">${viewModel.approvedCount}</strong> ${viewModel.approvedLabel} · <strong class="tone-warn">${viewModel.parkedCount}</strong> ${viewModel.parkedLabel}`;
}
