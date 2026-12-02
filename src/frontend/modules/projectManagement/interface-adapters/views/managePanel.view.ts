import type {
  ManagePanelViewModel,
  ManageRowViewModel,
} from '@/frontend/modules/projectManagement/interface-adapters/viewModels/managePanel.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function manageRowView(row: ManageRowViewModel): SafeHtml {
  return html`<div class="manage-row" data-local-path="${row.localPath}" data-enabled="${row.enabled}">
  <span class="manage-row-name">${row.name}</span>
  <span class="manage-row-path" title="${row.localPath}">${row.shortPath}</span>
  <button type="button" class="${row.toggleClassName}" data-action="toggle" data-local-path="${row.localPath}" data-enabled="${row.enabled}" aria-label="${row.toggleLabel}"><span class="row-toggle-icon"></span></button>
  <button type="button" class="manage-row-delete" data-action="delete" data-local-path="${row.localPath}" aria-label="${row.removeLabel}">×</button>
</div>`;
}

export function managePanelView(viewModel: ManagePanelViewModel): SafeHtml {
  return html`<div class="manage-panel-inner" data-open="${viewModel.open}">
  <div class="manage-rows">${viewModel.rows.map(manageRowView)}</div>
  <form class="add-form" data-action="add-repository">
    <input type="text" class="add-form-input" name="localPath" placeholder="${viewModel.pathPlaceholder}" autocomplete="off" spellcheck="false" />
    <button type="submit" class="add-form-submit">${viewModel.addLabel}</button>
  </form>
  <p class="add-form-error" data-role="error-message" hidden></p>
</div>`;
}
