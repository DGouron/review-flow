import type {
  ActiveJobsGateway,
  OverviewRefreshGateway,
} from '@/frontend/modules/capacity/entities/capacity.gateway.js';
import type {
  CapacityLoad,
  HeaderCapacity,
} from '@/frontend/modules/capacity/entities/headerCapacity.js';
import {
  headerCapacity,
  INITIAL_CAPACITY_LOAD,
  workloadChanged,
} from '@/frontend/modules/capacity/entities/headerCapacity.js';
import type { CapacityPresenter } from '@/frontend/modules/capacity/interface-adapters/presenters/capacity.presenter.js';
import {
  capacityBadgeView,
  capacityPopoverView,
} from '@/frontend/modules/capacity/interface-adapters/views/capacity.view.js';
import type { LoadCapacityUseCase } from '@/frontend/modules/capacity/usecases/loadCapacity.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { VisualEffects } from '@/frontend/shared/shell/browserPorts.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';

export type CapacityRegions = {
  /** `.capacity-popover-wrap`: the badge slot and the popover. */
  readonly wrap: ShellElement;
  readonly badgeSlot: ShellElement;
  /** The rendered `#header-capacity-badge`, looked up after each render. */
  readonly badge: () => ShellElement | null;
  readonly popover: ShellElement;
};

export type CapacityControllerDependencies = {
  loadCapacity: LoadCapacityUseCase;
  activeJobs: ActiveJobsGateway;
  overviewRefresh: OverviewRefreshGateway;
  presenter: CapacityPresenter;
  projectSelection: ReadableValue<ProjectSelection>;
  popovers: ShellPopovers;
  language: ReadableValue<Language>;
  effects: VisualEffects;
  /** Published for the monitoring view (legacy `lastHeaderCapacityVm.totalCapacity`). */
  totalCapacity: Pick<ObservableValue<number>, 'set'>;
};

/** Legacy settings save ended with `refreshHeaderCapacityBadge()`: the max concurrency may change. */
function isSettingsSave(selection: ProjectSelection): boolean {
  return (
    selection.kind === 'project' && selection.status === 'loaded' && selection.origin === 'saved'
  );
}

/** Legacy `applyHeaderCapacityViewModel`, `refreshHeaderCapacityBadge`, `renderCapacityPopover`. */
export class CapacityController {
  private regions: CapacityRegions | null = null;
  private load: CapacityLoad = INITIAL_CAPACITY_LOAD;
  private lastCapacity: HeaderCapacity | null = null;

  constructor(private readonly dependencies: CapacityControllerDependencies) {}

  mount(regions: CapacityRegions): () => void {
    this.regions = regions;
    const { popovers, projectSelection } = this.dependencies;
    const refreshOnOverview = (): void => {
      if (projectSelection.current().kind === 'overview') void this.refresh();
    };
    this.render();
    const stops = [
      this.dependencies.activeJobs.onChange(() => this.render()),
      this.dependencies.overviewRefresh.onServerState(refreshOnOverview),
      projectSelection.subscribe((selection) => {
        if (selection.kind === 'overview' || isSettingsSave(selection)) void this.refresh();
      }),
      popovers.subscribe(() => this.renderPopover()),
      this.dependencies.language.subscribe(() => {
        this.render();
        void this.refresh();
      }),
      delegateActions(regions.wrap, 'click', {
        'toggle-capacity': () => popovers.toggle('capacity'),
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  async refresh(): Promise<void> {
    const load = await this.dependencies.loadCapacity.execute();
    if (load === null) return;
    this.load = load;
    this.dependencies.totalCapacity.set(load.total);
    this.render();
  }

  private render(): void {
    const regions = this.regions;
    if (!regions) return;
    const capacity = headerCapacity(this.load, this.dependencies.activeJobs.current());
    const changed = this.lastCapacity !== null && workloadChanged(this.lastCapacity, capacity);
    this.lastCapacity = capacity;
    setHtmlIfChanged(
      regions.badgeSlot,
      capacityBadgeView(this.dependencies.presenter.present(capacity)),
    );
    if (changed) this.dependencies.effects.pulseFirstChild(regions.badgeSlot);
    this.renderPopover();
  }

  private renderPopover(): void {
    const regions = this.regions;
    if (!regions) return;
    const isOpen = this.dependencies.popovers.isOpen('capacity');
    regions.badge()?.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    regions.popover.hidden = !isOpen;
    if (!isOpen || this.lastCapacity === null) return;
    setHtmlIfChanged(
      regions.popover,
      capacityPopoverView(
        this.dependencies.presenter.presentPopover({
          capacity: this.lastCapacity,
          jobs: this.dependencies.activeJobs.current(),
        }),
      ),
    );
  }
}
