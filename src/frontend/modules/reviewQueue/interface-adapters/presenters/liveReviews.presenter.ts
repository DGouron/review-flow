import type { LiveReview } from '@/frontend/modules/reviewQueue/entities/liveReview.js';
import type { LiveReviewsViewModel } from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/liveReviews.viewModel.js';
import { sanitizeHttpUrl } from '@/frontend/shared/foundation/html.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

/** `42 s`, `3 min 5 s`, `1 h 04 min` (legacy `formatElapsed`). */
export function formatElapsed(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  if (minutes > 0) return `${minutes} min ${seconds} s`;
  return `${seconds} s`;
}

/** `#live-reviews`: one banner per active job (legacy `renderLiveReviewsHtml`). */
export class LiveReviewsPresenter implements Presenter<
  readonly LiveReview[],
  LiveReviewsViewModel
> {
  constructor(private readonly translator: Translator) {}

  /** The elapsed text of each started job, for the 1 s in-place refresh. */
  presentElapsed(reviews: readonly LiveReview[]): ReadonlyMap<string, string> {
    const texts = new Map<string, string>();
    for (const review of reviews) {
      if (review.elapsedMilliseconds !== null) {
        texts.set(review.jobId, formatElapsed(review.elapsedMilliseconds));
      }
    }
    return texts;
  }

  present(reviews: readonly LiveReview[]): LiveReviewsViewModel {
    const text = (key: string): string => this.translator.translate(`reviewQueue.${key}`);
    return {
      banners: reviews.map((review) => ({
        jobId: review.jobId,
        jobType: review.jobType,
        mrNumber: review.mrNumber,
        ariaLabel: text('live.label'),
        isRunning: review.isRunning,
        eyebrow: `${text(`live.${review.kind}`)} · ${review.project}`,
        url: sanitizeHttpUrl(review.url),
        number: `${review.prefix}${review.mrNumber}`,
        subject: review.subject,
        stepsLabel: text('live.steps'),
        steps: review.steps,
        elapsed:
          review.elapsedMilliseconds === null ? '' : formatElapsed(review.elapsedMilliseconds),
        tribunalLabel: review.jobType === 'review' ? text('tribunal.cta') : null,
        cancelLabel: text('live.cancel'),
      })),
    };
  }
}
