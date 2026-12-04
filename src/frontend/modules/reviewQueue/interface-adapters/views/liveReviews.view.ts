import type {
  LiveReviewBannerViewModel,
  LiveReviewsViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/liveReviews.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function stepsView(banner: LiveReviewBannerViewModel): SafeHtml | string {
  if (banner.steps.length === 0) return '';
  const chips = banner.steps.map(
    (step) => html`<span class="step is-${step.state}">${step.label}</span>`,
  );
  return html`<div class="live-steps" aria-label="${banner.stepsLabel}">${chips}</div>`;
}

function bannerView(banner: LiveReviewBannerViewModel): SafeHtml {
  const tribunal = banner.tribunalLabel
    ? html`<button type="button" class="btn btn-ghost" data-action="open-tribunal" data-job-id="${banner.jobId}" data-mr-number="${banner.mrNumber}">${banner.tribunalLabel}</button>`
    : '';
  return html`<section class="card live-review" aria-label="${banner.ariaLabel}" data-job-id="${banner.jobId}">
  <span class="dot ${banner.isRunning ? 'dot-live' : 'dot-neutral'}" aria-hidden="true"></span>
  <div class="live-title">
    <span class="eyebrow">${banner.eyebrow}</span>
    <a class="live-subject" href="${banner.url}" target="_blank" rel="noopener noreferrer"><span class="mr-number">${banner.number}</span>${banner.subject}</a>
  </div>
  ${stepsView(banner)}
  <span class="live-elapsed mono" data-elapsed-for="${banner.jobId}">${banner.elapsed}</span>
  ${tribunal}
  <button type="button" class="btn btn-ghost" data-action="cancel" data-job-id="${banner.jobId}" data-mr-number="${banner.mrNumber}" data-job-type="${banner.jobType}">${banner.cancelLabel}</button>
</section>`;
}

export function liveReviewsView(viewModel: LiveReviewsViewModel): SafeHtml {
  return html`${viewModel.banners.map(bannerView)}`;
}
