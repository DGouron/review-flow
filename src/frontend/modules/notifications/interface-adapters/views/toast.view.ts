import type { ToastViewModel } from '@/frontend/modules/notifications/interface-adapters/viewModels/notifications.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function toastView(viewModel: ToastViewModel): SafeHtml {
  return html`<div class="${viewModel.className}" role="${viewModel.role}" style="--toast-duration: ${viewModel.durationMilliseconds}ms;"><i data-lucide="${viewModel.iconName}" class="shell-toast-icon"></i><span>${viewModel.message}</span>${viewModel.actionLabel === null ? '' : html`<button type="button" class="shell-toast-action" data-action="toast-action">${viewModel.actionLabel}</button>`}<span class="shell-toast-progress"></span></div>`;
}
