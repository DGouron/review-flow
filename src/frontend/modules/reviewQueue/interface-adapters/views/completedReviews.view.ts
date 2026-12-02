import type {
  CompletedReviewsViewModel,
  ReviewFilesListViewModel,
  ReviewFileViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/completedReviews.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function mergedReviewsView(viewModel: CompletedReviewsViewModel): SafeHtml {
  return html`${viewModel.merged.map(
    (mergeRequest) => html`
          <div class="merged-review-row">
            ${
              mergeRequest.isClosed
                ? html`<span class="badge closed"><i data-lucide="git-pull-request-closed"></i> ${mergeRequest.badgeLabel}</span>`
                : html`<span class="badge merged"><i data-lucide="git-merge"></i> ${mergeRequest.badgeLabel}</span>`
            }
            <a href="${mergeRequest.url}" target="_blank" rel="noopener noreferrer" class="merged-review-link">${mergeRequest.text}</a>
          </div>`,
  )}`;
}

function reviewFileView(file: ReviewFileViewModel): SafeHtml {
  const toggle = html`data-action="toggle-review-file" data-filename="${file.encodedFilename}" role="button" tabindex="0"`;
  const content =
    file.content.kind === 'markdown'
      ? file.content.markup
      : html`<div class="empty-state">${file.content.text}</div>`;
  return html`
        <div class="review-accordion${file.isOpen ? ' open' : ''}" data-filename="${file.encodedFilename}">
          <div class="review-accordion-header">
            <div class="review-accordion-toggle" ${toggle}><i data-lucide="chevron-right"></i></div>
            <div class="review-status completed" ${toggle}></div>
            <div class="review-info" ${toggle} style="cursor: pointer;">
              <div class="review-title">${file.title}</div>
              <div class="review-meta">
                <span class="badge completed"><i data-lucide="${file.typeIcon}"></i> ${file.typeLabel}</span>
                <span style="margin-left: 0.5rem; color: #71717a;">${file.sizeText}</span>
              </div>
            </div>
            <div class="review-time" ${toggle} style="cursor: pointer;">${file.date}</div>
            <button class="btn-delete" data-action="delete-review-file" data-filename="${file.encodedFilename}" title="${file.deleteTitle}"><i data-lucide="trash-2"></i></button>
          </div>
          <div class="review-accordion-content">
            <div class="markdown-content" id="${file.contentId}">
              ${content}
            </div>
          </div>
        </div>
      `;
}

export function reviewFilesView(files: ReviewFilesListViewModel): SafeHtml {
  if (files.kind === 'empty') return html`<div class="empty-state">${files.text}</div>`;
  const visible = files.visible.map(reviewFileView);
  if (files.toggle === null) return html`${visible}`;
  const toggleButton = html`<button class="collapsible-toggle" data-action="toggle-review-files"><i data-lucide="${files.toggle.isExpanded ? 'chevron-up' : 'chevrons-down'}"></i> ${files.toggle.label}</button>`;
  if (files.toggle.isExpanded) return html`${visible}${toggleButton}`;
  return html`${visible}<div class="collapsible-hidden" id="collapsible-completed-reviews" style="display:none">${files.hidden.map(reviewFileView)}</div>${toggleButton}`;
}
