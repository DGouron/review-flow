import type {
  ActiveJob,
  HeaderCapacity,
} from '@/frontend/modules/capacity/entities/headerCapacity.js';
import type {
  CapacityBadgeViewModel,
  CapacityPopoverViewModel,
} from '@/frontend/modules/capacity/interface-adapters/viewModels/capacity.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type CapacityInput = {
  readonly capacity: HeaderCapacity;
  readonly jobs: readonly ActiveJob[];
};

/** Legacy `renderHeaderCapacityBadgeHtml` + `renderCapacityPopoverHtml` (SPEC-186, SPEC-239). */
export class CapacityPresenter implements Presenter<HeaderCapacity, CapacityBadgeViewModel> {
  constructor(private readonly translator: Translator) {}

  present(capacity: HeaderCapacity): CapacityBadgeViewModel {
    return {
      className: capacity.isSaturated
        ? 'pill header-capacity-badge header-capacity-badge--saturated'
        : 'pill header-capacity-badge',
      title: this.translator.translate(
        capacity.isSaturated ? 'capacity.saturated' : 'capacity.title',
      ),
      runningCount: capacity.runningCount,
      totalCapacity: capacity.totalCapacity,
      queuedCount: capacity.queuedCount,
    };
  }

  presentPopover(input: CapacityInput): CapacityPopoverViewModel {
    const running = input.jobs.filter((job) => !job.isQueued);
    return {
      title: this.translator.translate('capacity.popoverTitle'),
      items: running.map((job) => ({
        reference: `${job.id.startsWith('gitlab') ? '!' : '#'}${job.mrNumber}`,
        project: job.project,
        title: job.title,
      })),
      idleLabel: running.length === 0 ? this.translator.translate('capacity.idle') : null,
      summary: this.translator.translate('capacity.summary', {
        running: input.capacity.runningCount,
        max: input.capacity.totalCapacity,
        queued: input.jobs.length - running.length,
      }),
    };
  }
}
