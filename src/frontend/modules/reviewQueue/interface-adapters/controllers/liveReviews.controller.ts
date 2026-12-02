import { buildLiveReviews } from '@/frontend/modules/reviewQueue/entities/liveReview.js';
import type { ActiveJobsGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { QueuePrompts } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/reviewQueue.controller.js';
import type { LiveReviewsPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/liveReviews.presenter.js';
import { liveReviewsView } from '@/frontend/modules/reviewQueue/interface-adapters/views/liveReviews.view.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';

/** A `[data-elapsed-for]` span of a banner, updated in place every second. */
export type ElapsedSlot = {
  readonly dataset: { readonly [key: string]: string | undefined };
  textContent: string | null;
};

/** `#live-reviews` and a lookup of its rendered elapsed spans. */
export type LiveReviewsRegions = {
  readonly root: ViewRoot;
  readonly elapsedSlots: () => Iterable<ElapsedSlot>;
};

export type LiveReviewsControllerDependencies = {
  readonly activeJobs: ActiveJobsGateway;
  readonly presenter: LiveReviewsPresenter;
  readonly scheduler: Scheduler;
  readonly language: ReadableValue<Language>;
  readonly icons: IconRenderer;
  readonly intents: ShellIntents;
  readonly prompts: QueuePrompts;
};

const ELAPSED_TICK_MILLISECONDS = 1000;

/** Live review banners (legacy `renderLiveReviews` and the 1 s elapsed timer). */
export class LiveReviewsController {
  constructor(private readonly dependencies: LiveReviewsControllerDependencies) {}

  mount(regions: LiveReviewsRegions): () => void {
    const { root } = regions;
    const { activeJobs, scheduler, language } = this.dependencies;
    const render = (): void => this.render(root);
    render();
    const stops = [
      activeJobs.onChange(render),
      language.subscribe(render),
      scheduler.every(ELAPSED_TICK_MILLISECONDS, () => this.tick(regions)),
      delegateActions(root, 'click', {
        cancel: (element) =>
          this.dependencies.prompts.promptCancel({
            jobId: element.dataset.jobId ?? '',
            mrNumber: Number(element.dataset.mrNumber),
            jobType: element.dataset.jobType === 'followup' ? 'followup' : 'review',
          }),
        'open-tribunal': (element) => {
          const mrNumber = Number(element.dataset.mrNumber);
          this.dependencies.intents.openTribunal.request({
            jobId: element.dataset.jobId || null,
            mrNumber: element.dataset.mrNumber && Number.isFinite(mrNumber) ? mrNumber : null,
          });
        },
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }

  private render(root: ViewRoot): void {
    const reviews = buildLiveReviews(
      this.dependencies.activeJobs.current(),
      this.dependencies.scheduler.now(),
    );
    if (setHtmlIfChanged(root, liveReviewsView(this.dependencies.presenter.present(reviews)))) {
      this.dependencies.icons.refresh();
    }
  }

  /** Only the elapsed texts change, so the buttons under the pointer stay in place. */
  private tick(regions: LiveReviewsRegions): void {
    const reviews = buildLiveReviews(
      this.dependencies.activeJobs.current(),
      this.dependencies.scheduler.now(),
    );
    const elapsedTexts = this.dependencies.presenter.presentElapsed(reviews);
    for (const slot of regions.elapsedSlots()) {
      const elapsed = elapsedTexts.get(slot.dataset.elapsedFor ?? '');
      if (elapsed !== undefined) slot.textContent = elapsed;
    }
  }
}
