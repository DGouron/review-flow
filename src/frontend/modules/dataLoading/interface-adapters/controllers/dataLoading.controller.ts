import type { DataLoadingPresenter } from '@/frontend/modules/dataLoading/interface-adapters/presenters/dataLoading.presenter.js';
import type { DataLoadingViewModel } from '@/frontend/modules/dataLoading/interface-adapters/viewModels/dataLoading.viewModel.js';
import type {
  LoadingEvent,
  TrackDataLoadingUseCase,
} from '@/frontend/modules/dataLoading/usecases/trackDataLoading.usecase.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

export const INDICATOR_DELAY_MILLISECONDS = 260;
export const INDICATOR_MINIMUM_VISIBLE_MILLISECONDS = 420;

export type RefreshableSection = {
  readonly id: string;
  readonly element: ShellElement;
};

export type DataLoadingRegions = {
  readonly indicator: ShellElement;
  readonly label: ShellElement;
  readonly body: ShellElement;
  readonly sections: readonly RefreshableSection[];
};

export type DataLoadingControllerDependencies = {
  trackDataLoading: TrackDataLoadingUseCase;
  presenter: DataLoadingPresenter;
  scheduler: Scheduler;
  language: ReadableValue<Language>;
  icons: IconRenderer;
};

/** Legacy `updateLoadingStateUI`: shown 260 ms after a non-quiet load starts, kept at least 420 ms. */
export class DataLoadingController {
  private regions: DataLoadingRegions | null = null;
  private cancelShow: Cancel | null = null;
  private cancelHide: Cancel | null = null;
  private visibleSince: number | null = null;

  constructor(private readonly dependencies: DataLoadingControllerDependencies) {}

  mount(regions: DataLoadingRegions): () => void {
    this.regions = regions;
    this.renderLabel();
    const stopLanguage = this.dependencies.language.subscribe(() => this.renderLabel());
    return () => {
      stopLanguage();
      this.cancelPendingShow();
      this.cancelPendingHide();
      this.regions = null;
    };
  }

  track(event: LoadingEvent): void {
    const state = this.dependencies.trackDataLoading.execute(event);
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.presenter.present(state);
    regions.label.textContent = viewModel.label;
    if (viewModel.isLoading) this.renderLoading(regions, viewModel);
    else this.renderIdle(regions);
  }

  private renderLoading(regions: DataLoadingRegions, viewModel: DataLoadingViewModel): void {
    regions.body.classList.toggle('is-quiet-refresh', viewModel.isQuietRefresh);
    for (const section of regions.sections) {
      section.element.classList.toggle(
        'is-refreshing',
        viewModel.refreshingSectionIds.includes(section.id),
      );
    }
    if (!viewModel.showsIndicator) {
      this.cancelPendingShow();
      this.cancelPendingHide();
      this.visibleSince = null;
      this.hideIndicator(regions);
      return;
    }
    this.cancelPendingHide();
    if (this.visibleSince !== null || this.cancelShow !== null) return;
    this.cancelShow = this.dependencies.scheduler.after(INDICATOR_DELAY_MILLISECONDS, () => {
      this.cancelShow = null;
      regions.indicator.classList.remove('hidden');
      regions.body.classList.add('is-loading-data');
      this.visibleSince = this.dependencies.scheduler.now();
      this.dependencies.icons.refresh();
    });
  }

  private renderIdle(regions: DataLoadingRegions): void {
    regions.body.classList.remove('is-quiet-refresh');
    for (const section of regions.sections) section.element.classList.remove('is-refreshing');
    this.cancelPendingShow();
    if (this.visibleSince === null) {
      this.hideIndicator(regions);
      return;
    }
    const elapsed = this.dependencies.scheduler.now() - this.visibleSince;
    this.cancelPendingHide();
    this.cancelHide = this.dependencies.scheduler.after(
      Math.max(0, INDICATOR_MINIMUM_VISIBLE_MILLISECONDS - elapsed),
      () => {
        this.cancelHide = null;
        this.visibleSince = null;
        this.hideIndicator(regions);
      },
    );
  }

  private hideIndicator(regions: DataLoadingRegions): void {
    regions.indicator.classList.add('hidden');
    regions.body.classList.remove('is-loading-data');
  }

  private renderLabel(): void {
    if (!this.regions) return;
    this.regions.label.textContent = this.dependencies.presenter.present(
      this.dependencies.trackDataLoading.current(),
    ).label;
  }

  private cancelPendingShow(): void {
    this.cancelShow?.();
    this.cancelShow = null;
  }

  private cancelPendingHide(): void {
    this.cancelHide?.();
    this.cancelHide = null;
  }
}
