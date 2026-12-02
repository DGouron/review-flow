import type { AppShellRegions } from '@/frontend/main/appShell.main.js';
import { SHELL_VIEWS } from '@/frontend/shared/shell/navigation.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';

function element(className = ''): FakeShellElement {
  return new FakeShellElement(className);
}

/** Every stable element of `index.html` the shell drives, as Node fakes, plus the regions built on them. */
export function fakeAppShellPage() {
  const page = element();
  const body = element('shell');
  const root = element();
  const healthPopover = element('popover');
  const capacityBadge = element();
  const logList = element('sheet-logs-content');
  const views = SHELL_VIEWS.map((view) => ({ view, element: element('view') }));
  const regions = {
    navigation: { page, nav: element('view-nav'), views, projectCount: element('count hidden') },
    projectSwitcher: {
      switcher: element('project-switcher'),
      toggle: element(),
      label: element(),
      panel: element(),
      tabs: element(),
      setupLink: element('setup-cta'),
      setupText: element(),
      manageText: element(),
      body,
      overviewSection: element('overview-section'),
      configStatus: element('config-status hidden'),
      configInfo: element('config-info hidden'),
      slaLabel: element(),
    },
    chrome: {
      page,
      root,
      languageSlot: element(),
      textSizeSlot: element(),
      logsButton: element(),
      costsButton: element(),
      settingsButton: element(),
      settingsLabel: element(),
    },
    health: {
      health: element('health'),
      pill: element('pill'),
      popover: healthPopover,
      popoverTitle: element(),
      versionTag: element(),
      lines: element(),
      recheckButton: element(),
      aiEngineNotice: element('notice notice-danger hidden'),
      aiEngineNoticeTitle: element(),
      aiEngineNoticeInstruction: element(),
      aiEngineNoticeReload: element(),
      remediation: element(),
      platformNotice: element('notice notice-danger hidden'),
      platformNoticeTitle: element(),
      platformInstructions: element(),
      connectionIndicator: element('footer-connection'),
      connectionDot: element('dot dot-checking'),
      connectionMode: element(),
      footerVersion: element(),
    },
    versionUpdate: {
      popover: healthPopover,
      updateArea: element('version-update-area'),
      manualUpdate: element(),
    },
    capacity: {
      wrap: element('capacity-popover-wrap'),
      badgeSlot: element(),
      badge: () => capacityBadge,
      popover: element('popover'),
    },
    toasts: element('shell-toast-region'),
    logs: {
      page,
      sheet: element('sheet-panel'),
      overlay: element('sheet-overlay'),
      content: element('sheet-content'),
      body,
      logList: () => logList,
    },
    sessionMetrics: element(),
    dataLoading: {
      indicator: element('data-loading hidden'),
      label: element(),
      body,
      sections: [
        { id: 'review-queue', element: element('card review-queue') },
        { id: 'completed-reviews-section', element: element('card completed-reviews') },
      ],
    },
  } satisfies AppShellRegions;
  const isViewShown = (view: string): boolean =>
    views.find((container) => container.view === view)?.element.hidden === false;
  return { page, body, root, capacityBadge, logList, regions, isViewShown };
}
