import { SystemHealthController } from '@/frontend/modules/systemHealth/interface-adapters/controllers/systemHealth.controller.js';
import { VersionUpdateController } from '@/frontend/modules/systemHealth/interface-adapters/controllers/versionUpdate.controller.js';
import { ConnectionEventsRealtimeGateway } from '@/frontend/modules/systemHealth/interface-adapters/gateways/connectionEvents.realtime.gateway.js';
import {
  AiEngineStatusHttpGateway,
  PlatformCliHttpGateway,
} from '@/frontend/modules/systemHealth/interface-adapters/gateways/systemHealth.http.gateway.js';
import { VersionUpdateHttpGateway } from '@/frontend/modules/systemHealth/interface-adapters/gateways/versionUpdate.http.gateway.js';
import { ConnectionIndicatorPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/connectionIndicator.presenter.js';
import { HealthPanelPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/healthPanel.presenter.js';
import { LoginNoticesPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/loginNotices.presenter.js';
import { VersionUpdatePresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/versionUpdate.presenter.js';
import { CheckAiEngineUseCase } from '@/frontend/modules/systemHealth/usecases/checkAiEngine.usecase.js';
import { CheckForUpdatesUseCase } from '@/frontend/modules/systemHealth/usecases/checkForUpdates.usecase.js';
import { CheckPlatformCliUseCase } from '@/frontend/modules/systemHealth/usecases/checkPlatformCli.usecase.js';
import { CheckServerRestartedUseCase } from '@/frontend/modules/systemHealth/usecases/checkServerRestarted.usecase.js';
import { RequestVersionUpdateUseCase } from '@/frontend/modules/systemHealth/usecases/requestVersionUpdate.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type {
  ClipboardWriter,
  IconRenderer,
  PageControl,
} from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ServerStatusFeed, ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import type { WorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';

export type SystemHealthModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
  serverStatus: ServerStatusFeed;
  projectSelection: ReadableValue<ProjectSelection>;
  worktreeHealth: ReadableValue<WorktreeHealth | null>;
  popovers: ShellPopovers;
  notifier: Notifier;
  clipboard: ClipboardWriter;
  pageControl: PageControl;
  icons: IconRenderer;
};

export type SystemHealthModule = {
  readonly healthController: SystemHealthController;
  readonly versionUpdateController: VersionUpdateController;
};

export function composeSystemHealth(
  dependencies: SystemHealthModuleDependencies,
): SystemHealthModule {
  const version = new ObservableValue<ServerVersion>({
    current: '?',
    latest: null,
    updateAvailable: false,
  });
  dependencies.serverStatus.subscribe((report) => {
    if (report.kind === 'reachable') version.set(report.version);
  });
  const versionUpdateGateway = new VersionUpdateHttpGateway(dependencies.httpClient);
  const healthController = new SystemHealthController({
    checkAiEngine: new CheckAiEngineUseCase(new AiEngineStatusHttpGateway(dependencies.httpClient)),
    checkPlatformCli: new CheckPlatformCliUseCase(
      new PlatformCliHttpGateway(dependencies.httpClient),
    ),
    connectionEvents: new ConnectionEventsRealtimeGateway(dependencies.realtimeClient),
    healthPresenter: new HealthPanelPresenter(dependencies.translator),
    connectionPresenter: new ConnectionIndicatorPresenter(dependencies.translator),
    noticesPresenter: new LoginNoticesPresenter(dependencies.translator),
    serverStatus: dependencies.serverStatus,
    version,
    worktreeHealth: dependencies.worktreeHealth,
    projectSelection: dependencies.projectSelection,
    popovers: dependencies.popovers,
    language: dependencies.language,
    icons: dependencies.icons,
  });
  const versionUpdateController = new VersionUpdateController({
    checkForUpdates: new CheckForUpdatesUseCase(versionUpdateGateway),
    requestVersionUpdate: new RequestVersionUpdateUseCase(versionUpdateGateway),
    checkServerRestarted: new CheckServerRestartedUseCase(versionUpdateGateway),
    presenter: new VersionUpdatePresenter(dependencies.translator),
    version,
    serverStatus: dependencies.serverStatus,
    language: dependencies.language,
    notifier: dependencies.notifier,
    clipboard: dependencies.clipboard,
    pageControl: dependencies.pageControl,
    scheduler: dependencies.scheduler,
    icons: dependencies.icons,
  });
  return { healthController, versionUpdateController };
}
