import type { QueueFocus } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import type { ConfirmModalRegions } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueModals.controller.js';
import { composeReviewQueue } from '@/frontend/modules/reviewQueue/reviewQueue.composition.js';
import { reviewQueueTranslations } from '@/frontend/modules/reviewQueue/reviewQueue.translations.js';
import { WindowDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import { BrowserSparkEffects } from '@/frontend/shared/browser/sparkEffects.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

function element(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function isDialogOpen(id: string): boolean {
  const dialog = element(id);
  return dialog instanceof HTMLDialogElement && dialog.open;
}

const queueFocus: QueueFocus = {
  isSearchFocused: () => document.activeElement?.id === 'queue-search-input',
  focusSearch: () => {
    const input = element('queue-search-input');
    if (input instanceof HTMLInputElement) input.focus();
  },
  leaveField: () => {
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
  },
  isModalOpen: () => isDialogOpen('settings-modal') || isDialogOpen('dormant-close-modal'),
};

function confirmModal(
  prefix: string,
  messageId: string,
  backId: string,
): ConfirmModalRegions | null {
  const overlay = element(prefix);
  const title = element(`${prefix}-title`);
  const message = element(messageId);
  const back = element(backId);
  const confirm = element(`${prefix}-confirm`);
  if (!overlay || !title || !message || !back || !confirm) return null;
  return { overlay, title, message, back, confirm };
}

/**
 * Review queue — `#live-reviews`, `#review-queue`, `#completed-reviews-section`, `#cancel-modal`,
 * `#mark-merged-modal`, `#dormant-close-modal`, the queue keyboard shortcuts (lot 248).
 */
export const reviewQueueSlot: ViewSlot = {
  translations: [reviewQueueTranslations],
  mount(ports) {
    const queue = element('review-queue');
    const liveReviews = element('live-reviews');
    const cancel = confirmModal('cancel-modal', 'i18n-modal-message', 'i18n-modal-back');
    const markMerged = confirmModal(
      'mark-merged-modal',
      'i18n-mark-merged-modal-message',
      'i18n-mark-merged-modal-back',
    );
    const dormantClose = element('dormant-close-modal');
    const section = element('completed-reviews-section');
    const title = element('i18n-section-completed-reviews');
    const showLabel = element('i18n-completed-show');
    const hideLabel = element('i18n-completed-hide');
    const count = element('completed-reviews-count');
    const merged = element('merged-reviews');
    const files = element('recent-reviews');
    if (!queue || !liveReviews || !cancel || !markMerged) return () => {};
    if (!(dormantClose instanceof HTMLDialogElement)) return () => {};
    if (!section || !title || !showLabel || !hideLabel || !count || !merged || !files) {
      return () => {};
    }
    const reviewQueue = composeReviewQueue({
      ...ports,
      focus: queueFocus,
      dialogs: new WindowDialogs(window),
      sparks: new BrowserSparkEffects({
        viewportWidth: () => window.innerWidth,
        prefersReducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        createParticle: () => document.createElement('span'),
        append: (particle) => document.body.appendChild(particle),
        after: (delayMilliseconds, task) => ports.scheduler.after(delayMilliseconds, task),
        random: () => Math.random(),
      }),
    });
    return reviewQueue.mount({
      queue: { queue, page: document },
      liveReviews: {
        root: liveReviews,
        elapsedSlots: () => liveReviews.querySelectorAll<HTMLElement>('[data-elapsed-for]'),
      },
      completedReviews: { section, title, showLabel, hideLabel, count, merged, files },
      modals: { cancel, markMerged, dormantClose },
    });
  },
};
