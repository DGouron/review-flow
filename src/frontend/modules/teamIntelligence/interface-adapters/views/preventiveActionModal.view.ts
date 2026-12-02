import type { PreventiveActionModalViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamChrome.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

/** The content of `#pattern-action-modal`. */
export function preventiveActionModalView(viewModel: PreventiveActionModalViewModel): SafeHtml {
  if (viewModel.kind === 'none') return html``;
  return html`<div class="pattern-modal-content" role="dialog" aria-modal="true" aria-label="${viewModel.ariaLabel}">
  <div class="pattern-modal-header">
    <h3>${viewModel.title}</h3>
    <button type="button" class="btn btn-ghost" data-action="close-pattern-modal" aria-label="${viewModel.closeLabel}">×</button>
  </div>
  <p class="pattern-modal-target mono">${viewModel.targetLabel}</p>
  <pre class="pattern-modal-snippet"><code>${viewModel.snippet}</code></pre>
  <div class="pattern-modal-actions">
    <button type="button" class="btn btn-ghost" data-action="copy-pattern-snippet" data-pattern-id="${viewModel.patternId}">${viewModel.copyLabel}</button>
    <button type="button" class="btn btn-primary" data-action="confirm-apply-pattern" data-pattern-id="${viewModel.patternId}" data-target-path="${viewModel.targetPath}">${viewModel.applyLabel}</button>
  </div>
</div>`;
}
