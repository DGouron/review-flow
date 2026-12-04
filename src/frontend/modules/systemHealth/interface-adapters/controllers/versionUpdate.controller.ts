import type { UpdatePhase } from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import type { VersionUpdatePresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/versionUpdate.presenter.js';
import {
  manualUpdateView,
  versionUpdateButtonView,
} from '@/frontend/modules/systemHealth/interface-adapters/views/systemHealth.view.js';
import type { CheckForUpdatesUseCase } from '@/frontend/modules/systemHealth/usecases/checkForUpdates.usecase.js';
import type { CheckServerRestartedUseCase } from '@/frontend/modules/systemHealth/usecases/checkServerRestarted.usecase.js';
import type { RequestVersionUpdateUseCase } from '@/frontend/modules/systemHealth/usecases/requestVersionUpdate.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type {
  ClipboardWriter,
  IconRenderer,
  PageControl,
} from '@/frontend/shared/shell/browserPorts.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ServerStatusFeed, ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

export const RESTART_FIRST_CHECK_DELAY_MILLISECONDS = 3000;
export const RESTART_CHECK_INTERVAL_MILLISECONDS = 2000;
export const RESTART_CHECK_TIMEOUT_MILLISECONDS = 60000;

export type VersionUpdateRegions = {
  /** `#health-popover`: holds the update area and the manual command. */
  readonly popover: ShellElement;
  readonly updateArea: ShellElement;
  readonly manualUpdate: ShellElement;
};

export type VersionUpdateControllerDependencies = {
  checkForUpdates: CheckForUpdatesUseCase;
  requestVersionUpdate: RequestVersionUpdateUseCase;
  checkServerRestarted: CheckServerRestartedUseCase;
  presenter: VersionUpdatePresenter;
  version: ObservableValue<ServerVersion>;
  serverStatus: ServerStatusFeed;
  language: ReadableValue<Language>;
  notifier: Notifier;
  clipboard: ClipboardWriter;
  pageControl: PageControl;
  scheduler: Scheduler;
  icons: IconRenderer;
};

/** Legacy `checkForUpdates`, `triggerVersionUpdate`, `showManualUpdateCommand`, `copyUpdateCommand`. */
export class VersionUpdateController {
  private regions: VersionUpdateRegions | null = null;
  private phase: UpdatePhase = 'idle';
  private manualCommand: string | null = null;
  private readonly restartTimers: Cancel[] = [];

  constructor(private readonly dependencies: VersionUpdateControllerDependencies) {}

  mount(regions: VersionUpdateRegions): () => void {
    this.regions = regions;
    const renderIdle = (): void => this.changePhase('idle');
    this.render();
    const stops = [
      this.dependencies.version.subscribe(() => this.render()),
      this.dependencies.serverStatus.subscribe((report) => {
        if (report.kind === 'reachable') renderIdle();
      }),
      this.dependencies.language.subscribe(renderIdle),
      delegateActions(regions.popover, 'click', {
        'check-for-updates': () => void this.checkForUpdates(),
        'trigger-version-update': () => void this.triggerUpdate(),
        'copy-update-command': () => void this.copyCommand(),
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.restartTimers.forEach((cancel) => cancel());
      this.regions = null;
    };
  }

  private async checkForUpdates(): Promise<void> {
    const { presenter, notifier } = this.dependencies;
    this.changePhase('checking');
    const check = await this.dependencies.checkForUpdates.execute();
    if (check.kind === 'checked') {
      this.dependencies.version.set(check.version);
      if (!check.version.updateAvailable) notifier.notify(presenter.message('upToDate'), 'success');
    } else {
      notifier.notify(presenter.message('failed'), 'error');
    }
    this.changePhase('idle');
  }

  private async triggerUpdate(): Promise<void> {
    const { presenter, notifier } = this.dependencies;
    this.changePhase('updating');
    const outcome = await this.dependencies.requestVersionUpdate.execute();
    switch (outcome.kind) {
      case 'started':
        this.changePhase('restarting');
        notifier.notify(presenter.message('restarting'), 'info');
        this.waitForRestart();
        return;
      case 'permission-denied':
        this.changePhase('idle');
        this.toggleManualCommand(outcome.command);
        return;
      case 'refused':
        notifier.notify(presenter.refusal(outcome.motive), 'error');
        this.changePhase('idle');
        return;
      case 'failed':
        notifier.notify(outcome.error ?? presenter.message('failed'), 'error');
        this.changePhase('idle');
    }
  }

  private waitForRestart(): void {
    const { scheduler } = this.dependencies;
    this.restartTimers.push(
      scheduler.after(RESTART_FIRST_CHECK_DELAY_MILLISECONDS, () => {
        const stopPolling = scheduler.every(RESTART_CHECK_INTERVAL_MILLISECONDS, () => {
          void this.reloadOnceRestarted(stopPolling);
        });
        this.restartTimers.push(stopPolling);
        this.restartTimers.push(scheduler.after(RESTART_CHECK_TIMEOUT_MILLISECONDS, stopPolling));
      }),
    );
  }

  private async reloadOnceRestarted(stopPolling: Cancel): Promise<void> {
    if (!(await this.dependencies.checkServerRestarted.execute())) return;
    stopPolling();
    this.dependencies.pageControl.reload();
  }

  private toggleManualCommand(command: string): void {
    const regions = this.regions;
    if (!regions) return;
    if (this.manualCommand !== null) {
      this.manualCommand = null;
      regions.manualUpdate.innerHTML = '';
      return;
    }
    this.manualCommand = command;
    regions.manualUpdate.innerHTML = manualUpdateView(
      this.dependencies.presenter.presentManualUpdate(command),
    ).toString();
    this.dependencies.icons.refresh();
  }

  private async copyCommand(): Promise<void> {
    if (this.manualCommand === null) return;
    try {
      await this.dependencies.clipboard.write(this.manualCommand);
      this.dependencies.notifier.notify(
        this.dependencies.presenter.message('commandCopied'),
        'success',
      );
    } catch {
      return;
    }
  }

  private changePhase(phase: UpdatePhase): void {
    this.phase = phase;
    this.render();
  }

  private render(): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.presenter.present({
      version: this.dependencies.version.current(),
      phase: this.phase,
    });
    if (setHtmlIfChanged(regions.updateArea, versionUpdateButtonView(viewModel))) {
      this.dependencies.icons.refresh();
    }
  }
}
