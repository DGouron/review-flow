import type { EngineChoice } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import { DEFAULT_ENGINE_CHOICE } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import type { MonitoringPresenter } from '@/frontend/modules/monitoring/interface-adapters/presenters/monitoring.presenter.js';
import { monitoringView } from '@/frontend/modules/monitoring/interface-adapters/views/monitoring.view.js';
import type { RefreshMonitoringUseCase } from '@/frontend/modules/monitoring/usecases/refreshMonitoring.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionRoot, ViewTarget } from '@/frontend/shared/foundation/domSeam.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { loadedProjectConfig } from '@/frontend/shared/shell/projectSelection.js';

export const MONITORING_POLL_MILLISECONDS = 5000;

export type TextTarget = { textContent: string | null };

export type MonitoringRegions = {
  /** `#view-monitoring`: carries the refresh button. */
  readonly view: ActionRoot;
  readonly title: TextTarget;
  readonly subtitle: TextTarget;
  readonly refreshLabel: TextTarget;
  readonly section: ViewTarget;
};

export type MonitoringControllerDependencies = {
  refreshMonitoring: RefreshMonitoringUseCase;
  presenter: MonitoringPresenter;
  scheduler: Scheduler;
  navigation: ReadableValue<ShellViewName>;
  language: ReadableValue<Language>;
  projectSelection: ReadableValue<ProjectSelection>;
  reviewCapacity: ReadableValue<number>;
};

/** `#view-monitoring`: polled every 5 s only while shown (legacy `createMonitoringPoller` + `setActiveView`). */
export class MonitoringController {
  private regions: MonitoringRegions | null = null;
  private cancelPoll: Cancel | null = null;
  private refreshing = false;
  private engine: EngineChoice = DEFAULT_ENGINE_CHOICE;

  constructor(private readonly dependencies: MonitoringControllerDependencies) {}

  mount(regions: MonitoringRegions): () => void {
    this.regions = regions;
    const { navigation, language, projectSelection } = this.dependencies;
    this.rememberEngine(projectSelection.current());
    this.renderHeader();
    this.renderSection();
    this.followView(navigation.current());
    const stops = [
      navigation.subscribe((view) => this.followView(view)),
      projectSelection.subscribe((selection) => this.rememberEngine(selection)),
      language.subscribe(() => {
        this.renderHeader();
        this.renderSection();
      }),
      delegateActions(regions.view, 'click', {
        'refresh-monitoring': () => void this.load(),
      }),
    ];
    return () => {
      this.stopPolling();
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  private followView(view: ShellViewName): void {
    if (view === 'monitoring') this.startPolling();
    else this.stopPolling();
  }

  private startPolling(): void {
    if (this.cancelPoll !== null) return;
    void this.tick();
    this.cancelPoll = this.dependencies.scheduler.every(
      MONITORING_POLL_MILLISECONDS,
      () => void this.tick(),
    );
  }

  private stopPolling(): void {
    this.cancelPoll?.();
    this.cancelPoll = null;
  }

  private async tick(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      await this.load();
    } finally {
      this.refreshing = false;
    }
  }

  private async load(): Promise<void> {
    await this.dependencies.refreshMonitoring.execute();
    this.renderSection();
  }

  private rememberEngine(selection: ProjectSelection): void {
    const config = loadedProjectConfig(selection);
    if (config === null) return;
    this.engine = {
      provider: config.provider ?? DEFAULT_ENGINE_CHOICE.provider,
      model: config.model ?? config.defaultModel ?? DEFAULT_ENGINE_CHOICE.model,
    };
  }

  private renderHeader(): void {
    const regions = this.regions;
    if (regions === null) return;
    const header = this.dependencies.presenter.presentHeader();
    regions.title.textContent = header.title;
    regions.subtitle.textContent = header.subtitle;
    regions.refreshLabel.textContent = header.refreshLabel;
  }

  private renderSection(): void {
    const regions = this.regions;
    if (regions === null) return;
    const totalCapacity = this.dependencies.reviewCapacity.current();
    const viewModel = this.dependencies.presenter.present({
      reading: this.dependencies.refreshMonitoring.current(),
      engine: this.engine,
      concurrencyLimit: totalCapacity === 0 ? null : totalCapacity,
    });
    setHtmlIfChanged(regions.section, monitoringView(viewModel));
  }
}
