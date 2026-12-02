import type { DormantCloseModalViewModel } from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/queueModals.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

/** Legacy `renderDormantCloseModalHtml`; the form and its cancel button gain `data-action` instead of listeners. */
export function dormantCloseModalView(viewModel: DormantCloseModalViewModel): SafeHtml {
  return html`<form class="dormant-close-modal__form" method="dialog" data-action="submit-dormant-close">
      <h2 class="settings-modal__title">${viewModel.title}</h2>
      <div class="dormant-close-modal__summary">
        <div><strong>${viewModel.authorLabel}</strong> ${viewModel.author}</div>
        <div><strong>${viewModel.countLabel}</strong> ${viewModel.count}</div>
        <div><strong>${viewModel.repositoryLabel}</strong> <span class="mono">${viewModel.repository}</span></div>
      </div>
      <p class="settings-modal__hint">${viewModel.branchNote}</p>
      <label class="settings-modal__field">
        <span class="settings-modal__label">${viewModel.commentLabel}</span>
        <textarea name="comment" rows="4" class="settings-modal__input dormant-close-modal__textarea">${viewModel.comment}</textarea>
      </label>
      <p class="settings-modal__error dormant-close-modal__error" aria-live="polite">${viewModel.error}</p>
      <div class="settings-modal__actions">
        <button type="button" class="btn btn-ghost dormant-close-modal__cancel" data-action="cancel-dormant-close">${viewModel.cancelLabel}</button>
        <button type="submit" class="btn btn-primary dormant-close-modal__submit"${viewModel.isClosing ? html` disabled` : ''}>${viewModel.submitLabel}</button>
      </div>
    </form>`;
}
