import type { AppShellRegions } from '@/frontend/main/appShell.main.js';
import { APP_SHELL_TRANSLATIONS, mountAppShell } from '@/frontend/main/appShell.main.js';
import { economicsSlot } from '@/frontend/main/slots/economics.slot.main.js';
import { monitoringSlot } from '@/frontend/main/slots/monitoring.slot.main.js';
import { overviewSlot } from '@/frontend/main/slots/overview.slot.main.js';
import { prDetailSlot } from '@/frontend/main/slots/prDetail.slot.main.js';
import { projectManagementSlot } from '@/frontend/main/slots/projectManagement.slot.main.js';
import { reviewQueueSlot } from '@/frontend/main/slots/reviewQueue.slot.main.js';
import { settingsSlot } from '@/frontend/main/slots/settings.slot.main.js';
import { teamSlot } from '@/frontend/main/slots/team.slot.main.js';
import { tribunalSlot } from '@/frontend/main/slots/tribunal.slot.main.js';
import { worktreesSlot } from '@/frontend/main/slots/worktrees.slot.main.js';
import {
  attachButtonRipples,
  BrowserClipboard,
  BrowserDesktopNotifier,
  BrowserPageControl,
  BrowserVisualEffects,
  LucideIconRenderer,
} from '@/frontend/shared/browser/browserShellAdapters.js';
import { openBrowserSocket } from '@/frontend/shared/foundation/browserSocket.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { BrowserScheduler } from '@/frontend/shared/foundation/scheduler.js';
import { DictionaryTranslator, parseLanguage } from '@/frontend/shared/foundation/translator.js';
import { WebSocketRealtimeClient } from '@/frontend/shared/foundation/webSocketRealtimeClient.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';
import { parseShellView } from '@/frontend/shared/shell/navigation.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

const LANGUAGE_STORAGE_KEY = 'review-flow-language';

/** One entry per view migrated by wave 3: each lot replaces its own placeholder in its slot file. */
const VIEW_SLOTS: readonly ViewSlot[] = [
  reviewQueueSlot,
  prDetailSlot,
  teamSlot,
  worktreesSlot,
  monitoringSlot,
  overviewSlot,
  projectManagementSlot,
  settingsSlot,
  economicsSlot,
  tribunalSlot,
];

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing shell element #${id}`);
  return found;
}

function firstElement(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Missing shell element ${selector}`);
  return found;
}

function viewContainers(): AppShellRegions['navigation']['views'] {
  return [...document.querySelectorAll<HTMLElement>('.view')].flatMap((container) => {
    const view = parseShellView(container.dataset.view);
    return view === null ? [] : [{ view, element: container }];
  });
}

function pageRegions(): AppShellRegions {
  return {
    navigation: {
      page: document,
      nav: element('view-nav'),
      views: viewContainers(),
      projectCount: element('project-switcher-count'),
    },
    projectSwitcher: {
      switcher: firstElement('.project-switcher'),
      toggle: element('project-switcher-toggle'),
      label: element('project-switcher-label'),
      panel: element('project-switcher-panel'),
      tabs: element('dashboard-tabs'),
      setupLink: element('setup-cta'),
      setupText: element('i18n-setup-cta'),
      manageText: element('i18n-manage-projects'),
      body: document.body,
      overviewSection: element('overview-section'),
      configStatus: element('config-status'),
      configInfo: element('config-info'),
      slaLabel: element('header-sla-label'),
    },
    chrome: {
      page: document,
      root: document.documentElement,
      languageSlot: element('language-toggle-slot'),
      textSizeSlot: element('text-size-toggle-slot'),
      logsButton: element('toggle-logs-btn'),
      costsButton: element('open-economics-sheet-btn'),
      settingsButton: element('open-settings-modal-btn'),
      settingsLabel: element('header-settings-label'),
    },
    health: {
      health: firstElement('.health'),
      pill: element('health-pill'),
      popover: element('health-popover'),
      popoverTitle: element('health-popover-title'),
      versionTag: element('health-version-tag'),
      lines: element('health-lines'),
      recheckButton: element('recheck-claude-btn'),
      aiEngineNotice: element('claude-login-section'),
      aiEngineNoticeTitle: element('i18n-claude-login-title'),
      aiEngineNoticeInstruction: element('i18n-claude-login-instruction'),
      aiEngineNoticeReload: element('i18n-claude-login-reload'),
      remediation: element('ai-engine-remediation'),
      platformNotice: element('git-login-section'),
      platformNoticeTitle: element('git-login-title'),
      platformInstructions: element('git-login-instructions'),
      connectionIndicator: element('connection-indicator'),
      connectionDot: element('connection-dot'),
      connectionMode: element('connection-mode'),
      footerVersion: element('footer-version'),
    },
    versionUpdate: {
      popover: element('health-popover'),
      updateArea: element('version-update-area'),
      manualUpdate: element('version-manual-update-container'),
    },
    capacity: {
      wrap: firstElement('.capacity-popover-wrap'),
      badgeSlot: element('header-capacity-badge-slot'),
      badge: () => document.getElementById('header-capacity-badge'),
      popover: element('capacity-popover'),
    },
    toasts: element('toast-container'),
    logs: {
      page: document,
      sheet: element('mr-sheet'),
      overlay: element('mr-sheet-overlay'),
      content: element('mr-sheet-content'),
      body: document.body,
      logList: () => document.querySelector<HTMLElement>('.sheet-logs-content'),
    },
    sessionMetrics: element('session-metrics'),
    dataLoading: {
      indicator: element('data-loading-state'),
      label: element('i18n-loading-data'),
      body: document.body,
      sections: ['review-queue', 'completed-reviews-section'].map((id) => ({
        id,
        element: element(id),
      })),
    },
  };
}

const storage = new WebStorage(window.localStorage);
const scheduler = new BrowserScheduler();
const httpClient = new FetchHttpClient((url, init) => window.fetch(url, init));
const realtimeClient = new WebSocketRealtimeClient({
  url: `ws://${window.location.host}/ws`,
  openSocket: openBrowserSocket,
  scheduler,
});
const translator = new DictionaryTranslator(
  parseLanguage(storage.read(LANGUAGE_STORAGE_KEY)) ?? 'en',
  [...APP_SHELL_TRANSLATIONS, ...VIEW_SLOTS.flatMap((slot) => slot.translations)],
);

attachButtonRipples(document, window);
const shell = mountAppShell(
  {
    httpClient,
    realtimeClient,
    scheduler,
    translator,
    storage,
    icons: new LucideIconRenderer(window),
    pageControl: new BrowserPageControl(window),
    clipboard: new BrowserClipboard(window.navigator.clipboard ?? null),
    desktopNotifier: new BrowserDesktopNotifier(
      typeof Notification === 'undefined' ? null : Notification,
      window,
    ),
    effects: new BrowserVisualEffects(),
  },
  pageRegions(),
);
for (const slot of VIEW_SLOTS) slot.mount(shell.ports);
shell.start();
realtimeClient.connect();
