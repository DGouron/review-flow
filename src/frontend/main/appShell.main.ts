import { composeCapacity } from '@/frontend/modules/capacity/capacity.composition.js';
import { capacityTranslations } from '@/frontend/modules/capacity/capacity.translations.js';
import { INITIAL_CAPACITY_LOAD } from '@/frontend/modules/capacity/entities/headerCapacity.js';
import type { CapacityRegions } from '@/frontend/modules/capacity/interface-adapters/controllers/capacity.controller.js';
import { composeDataLoading } from '@/frontend/modules/dataLoading/dataLoading.composition.js';
import { dataLoadingTranslations } from '@/frontend/modules/dataLoading/dataLoading.translations.js';
import type { DataLoadingRegions } from '@/frontend/modules/dataLoading/interface-adapters/controllers/dataLoading.controller.js';
import type { LogsSheetRegions } from '@/frontend/modules/logs/interface-adapters/controllers/logsSheet.controller.js';
import { composeLogs } from '@/frontend/modules/logs/logs.composition.js';
import { logsTranslations } from '@/frontend/modules/logs/logs.translations.js';
import { composeNotifications } from '@/frontend/modules/notifications/notifications.composition.js';
import { notificationsTranslations } from '@/frontend/modules/notifications/notifications.translations.js';
import type { ProjectSwitcherRegions } from '@/frontend/modules/projectSelection/interface-adapters/controllers/projectSwitcher.controller.js';
import { composeProjectSelection } from '@/frontend/modules/projectSelection/projectSelection.composition.js';
import { projectSelectionTranslations } from '@/frontend/modules/projectSelection/projectSelection.translations.js';
import { composeServerActivity } from '@/frontend/modules/serverActivity/serverActivity.composition.js';
import { composeSessionMetrics } from '@/frontend/modules/sessionMetrics/sessionMetrics.composition.js';
import { sessionMetricsTranslations } from '@/frontend/modules/sessionMetrics/sessionMetrics.translations.js';
import type { ShellChromeRegions } from '@/frontend/modules/shellChrome/interface-adapters/controllers/shellChrome.controller.js';
import { composeShellChrome } from '@/frontend/modules/shellChrome/shellChrome.composition.js';
import { shellChromeTranslations } from '@/frontend/modules/shellChrome/shellChrome.translations.js';
import type { ViewNavigationRegions } from '@/frontend/modules/shellNavigation/interface-adapters/controllers/viewNavigation.controller.js';
import { composeShellNavigation } from '@/frontend/modules/shellNavigation/shellNavigation.composition.js';
import { shellNavigationTranslations } from '@/frontend/modules/shellNavigation/shellNavigation.translations.js';
import type { SystemHealthRegions } from '@/frontend/modules/systemHealth/interface-adapters/controllers/systemHealth.controller.js';
import type { VersionUpdateRegions } from '@/frontend/modules/systemHealth/interface-adapters/controllers/versionUpdate.controller.js';
import { composeSystemHealth } from '@/frontend/modules/systemHealth/systemHealth.composition.js';
import { systemHealthTranslations } from '@/frontend/modules/systemHealth/systemHealth.translations.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type {
  DictionaryTranslator,
  TranslationDictionary,
} from '@/frontend/shared/foundation/translator.js';
import type {
  ClipboardWriter,
  DesktopNotifier,
  IconRenderer,
  PageControl,
  VisualEffects,
} from '@/frontend/shared/shell/browserPorts.js';
import { ExplainingPullRequestsChannel } from '@/frontend/shared/shell/explainingPullRequests.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import { ReviewQueueRowsChannel } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';
import type { ShellPorts } from '@/frontend/shared/shell/viewSlot.js';
import { PublishedWorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';

/** Every dictionary of the shell; `app.main.ts` adds the slot dictionaries. */
export const APP_SHELL_TRANSLATIONS: readonly TranslationDictionary[] = [
  shellNavigationTranslations,
  projectSelectionTranslations,
  shellChromeTranslations,
  systemHealthTranslations,
  capacityTranslations,
  notificationsTranslations,
  logsTranslations,
  sessionMetricsTranslations,
  dataLoadingTranslations,
];

export type AppShellDependencies = {
  readonly httpClient: HttpClient;
  readonly realtimeClient: RealtimeClient;
  readonly scheduler: Scheduler;
  readonly translator: DictionaryTranslator;
  readonly storage: BrowserStorage;
  readonly icons: IconRenderer;
  readonly pageControl: PageControl;
  readonly clipboard: ClipboardWriter;
  readonly desktopNotifier: DesktopNotifier;
  readonly effects: VisualEffects;
};

export type AppShellRegions = {
  readonly navigation: ViewNavigationRegions;
  readonly projectSwitcher: ProjectSwitcherRegions;
  readonly chrome: ShellChromeRegions;
  readonly health: SystemHealthRegions;
  readonly versionUpdate: VersionUpdateRegions;
  readonly capacity: CapacityRegions;
  readonly toasts: ViewRoot;
  readonly logs: LogsSheetRegions;
  readonly sessionMetrics: ShellElement;
  readonly dataLoading: DataLoadingRegions;
};

export type AppShell = {
  /** Handed to every view slot. */
  readonly ports: ShellPorts;
  /** Starts the polls, the start-up checks and the project restore; call it once the slots are mounted. */
  start(): void;
  unmount(): void;
};

/** Composes and mounts the shell modules, wiring them through the shell ports. Instantiates only. */
export function mountAppShell(
  dependencies: AppShellDependencies,
  regions: AppShellRegions,
): AppShell {
  const { httpClient, realtimeClient, scheduler, translator, storage, icons } = dependencies;
  const popovers = new ShellPopovers();
  const language = new LanguageSwitch(translator);
  const dataLoading = composeDataLoading({ scheduler, translator, language, icons });
  const serverActivity = composeServerActivity({
    httpClient,
    realtimeClient,
    scheduler,
    loading: dataLoading.loading,
  });
  const notifications = composeNotifications({
    scheduler,
    translator,
    reviewJobs: serverActivity.reviewJobs,
    desktopNotifier: dependencies.desktopNotifier,
    icons,
  });
  const projects = composeProjectSelection({
    httpClient,
    storage,
    translator,
    language,
    popovers,
    icons,
  });
  const navigation = composeShellNavigation({
    storage,
    translator,
    language,
    projectSelection: projects.projectSelection,
    pageControl: dependencies.pageControl,
    icons,
  });
  const chrome = composeShellChrome({
    httpClient,
    storage,
    translator,
    languageSwitch: language,
    popovers,
  });
  const worktreeHealth = new PublishedWorktreeHealth();
  const health = composeSystemHealth({
    httpClient,
    realtimeClient,
    scheduler,
    translator,
    language,
    serverStatus: serverActivity.serverStatus,
    projectSelection: projects.projectSelection,
    worktreeHealth,
    popovers,
    notifier: notifications.toastRegion,
    clipboard: dependencies.clipboard,
    pageControl: dependencies.pageControl,
    icons,
  });
  const reviewCapacity = new ObservableValue<number>(INITIAL_CAPACITY_LOAD.total);
  const capacity = composeCapacity({
    httpClient,
    realtimeClient,
    translator,
    language,
    reviewJobs: serverActivity.reviewJobs,
    projectSelection: projects.projectSelection,
    popovers,
    effects: dependencies.effects,
    totalCapacity: reviewCapacity,
  });
  const logs = composeLogs({ httpClient, realtimeClient, translator, icons });
  const sessionMetrics = composeSessionMetrics({ scheduler, translator, language });

  const stops = [
    dataLoading.controller.mount(regions.dataLoading),
    notifications.toastRegion.mount(regions.toasts),
    projects.controller.mount(regions.projectSwitcher),
    navigation.controller.mount(regions.navigation),
    chrome.mount(regions.chrome),
    health.healthController.mount(regions.health),
    health.versionUpdateController.mount(regions.versionUpdate),
    capacity.mount(regions.capacity),
    logs.mount(regions.logs),
    sessionMetrics.mount(regions.sessionMetrics),
  ];

  return {
    ports: {
      httpClient,
      realtimeClient,
      scheduler,
      translator,
      storage,
      language,
      projectSelection: projects.projectSelection,
      repositories: projects.repositories,
      navigation: navigation.navigation,
      navigationBadges: navigation.navigationBadges,
      notifier: notifications.toastRegion,
      sessionActivity: sessionMetrics,
      loading: dataLoading.loading,
      reviewJobs: serverActivity.reviewJobs,
      reviewQueueRows: new ReviewQueueRowsChannel(),
      icons,
      clipboard: dependencies.clipboard,
      intents: {
        openTribunal: new IntentChannel(),
        focusReviewQueue: new IntentChannel(),
        reviewFilesChanged: new IntentChannel(),
        openPullRequestDetail: new IntentChannel(),
        openMergeRequestDetail: new IntentChannel(),
        reviewQueueCommand: new IntentChannel(),
      },
      reviewCapacity,
      worktreeHealth,
      slaImpactPreview: new SlaImpactPreview(),
      explainingPullRequests: new ExplainingPullRequestsChannel(),
    },
    start() {
      stops.push(notifications.reviewNotifications.start(), serverActivity.controller.start());
      void health.healthController.start();
      void chrome.start();
      void projects.controller.start();
      void capacity.refresh();
    },
    unmount() {
      stops.forEach((stop) => stop());
    },
  };
}
