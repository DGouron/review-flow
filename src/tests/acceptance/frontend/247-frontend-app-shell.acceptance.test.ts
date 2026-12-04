import { APP_SHELL_TRANSLATIONS, mountAppShell } from '@/frontend/main/appShell.main.js';
import type { Language, TranslationDictionary } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ShellPorts, ViewSlot } from '@/frontend/shared/shell/viewSlot.js';
import { placeholderViewSlot } from '@/frontend/shared/shell/viewSlot.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { StatusPayloadBuilder } from '@/tests/builders/frontend/statusPayload.builder.js';
import { fakeAppShellPage } from '@/tests/helpers/frontend/fakeAppShellPage.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingDesktopNotifier,
  RecordingPageControl,
  RecordingVisualEffects,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

const API_PROJECT_CONFIG = '/api/project-config?path=%2Frepos%2Fapi';

function fakeServer(): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson('GET', '/api/status', new StatusPayloadBuilder().build())
    .answerJson('GET', '/api/repositories', {
      repositories: [new RepositoryPayloadBuilder().named('api').build()],
    })
    .answerJson('GET', API_PROJECT_CONFIG, {
      success: true,
      config: new ProjectConfigPayloadBuilder()
        .onGitlab()
        .withEngine('anthropic', 'opus-4')
        .withReviewSlaHours(12)
        .build(),
    })
    .answerJson('GET', '/api/settings', { language: null })
    .answerJson('POST', '/api/settings/language', { success: true })
    .answerJson('GET', '/api/ai-engine/status', { available: true, statusLabel: 'Claude Code 2.1' })
    .answerJson('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi', {
      available: true,
      statusLabel: 'Claude Code 2.1',
    })
    .answerJson('GET', '/api/gitlab/status', {
      available: true,
      authenticated: true,
      username: 'damien',
    })
    .answerJson('GET', '/api/overview', { headerCapacity: { runningCount: 1, totalCapacity: 2 } })
    .answerJson('GET', '/api/logs', { logs: [] });
}

type ShellOptions = {
  readonly language?: Language;
  readonly stored?: Record<string, string>;
  readonly slots?: readonly ViewSlot[];
  readonly server?: FakeHttpServer;
};

async function startedShell(options: ShellOptions = {}) {
  const server = options.server ?? fakeServer();
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const pageControl = new RecordingPageControl();
  const desktopNotifier = new RecordingDesktopNotifier();
  const slots = options.slots ?? [placeholderViewSlot()];
  const dictionaries: TranslationDictionary[] = [
    ...APP_SHELL_TRANSLATIONS,
    ...slots.flatMap((slot) => slot.translations),
  ];
  const translator = new DictionaryTranslator(options.language ?? 'en', dictionaries);
  const page = fakeAppShellPage();
  const shell = mountAppShell(
    {
      httpClient: server.httpClient(),
      realtimeClient,
      scheduler,
      translator,
      storage: new InMemoryStorage(options.stored ?? {}),
      icons: new CountingIconRenderer(),
      pageControl,
      clipboard: new RecordingClipboard(),
      desktopNotifier,
      effects: new RecordingVisualEffects(),
    },
    page.regions,
  );
  for (const slot of slots) slot.mount(shell.ports);
  shell.start();
  await flushPendingWork();
  return { server, realtimeClient, scheduler, pageControl, desktopNotifier, shell, ...page };
}

describe('SPEC-247 frontend app shell', () => {
  describe('view navigation', () => {
    it('default view: opens the queue and hides the other views', async () => {
      const { isViewShown } = await startedShell();

      expect(isViewShown('queue')).toBe(true);
      expect(['tribunal', 'team', 'worktrees', 'monitoring'].some(isViewShown)).toBe(false);
    });

    it('stored view: reopens the remembered view', async () => {
      const { isViewShown, regions } = await startedShell({
        stored: { 'review-flow-active-view': 'team' },
      });

      expect(isViewShown('team')).toBe(true);
      expect(regions.navigation.nav.innerHTML).toContain(
        'class="nav-button is-active" data-action="view" data-view="team" aria-current="page">Team',
      );
    });

    it('switch view: shows the clicked view', async () => {
      const { page, isViewShown, shell } = await startedShell();

      page.clickAction('view', { view: 'worktrees' });

      expect(isViewShown('worktrees')).toBe(true);
      expect(shell.ports.navigation.current()).toBe('worktrees');
    });

    it('queue badge: renders the count published by the queue view and the switcher count', async () => {
      const { shell, regions } = await startedShell({
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      shell.ports.navigationBadges.publish({ queue: 7, tribunalLive: true });

      expect(regions.navigation.nav.innerHTML).toContain('Reviews<span class="count">7</span>');
      expect(regions.navigation.nav.innerHTML).toContain(
        '<span class="nav-live-pill mono">LIVE</span>',
      );
      expect(regions.navigation.projectCount.textContent).toBe('7');
      expect(regions.navigation.projectCount.classList.contains('hidden')).toBe(false);
    });
  });

  describe('project selection', () => {
    it('restore project: reopens the remembered project and loads its config', async () => {
      const { regions, server, shell } = await startedShell({
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      expect(shell.ports.projectSelection.current()).toMatchObject({
        kind: 'project',
        path: '/repos/api',
        status: 'loaded',
      });
      expect(regions.projectSwitcher.label.textContent).toBe('api');
      expect(regions.projectSwitcher.configInfo.innerHTML).toContain('<span>GitLab</span>');
      expect(regions.projectSwitcher.configInfo.innerHTML).toContain(
        'AI engine: <strong>Anthropic / opus-4</strong>',
      );
      expect(regions.projectSwitcher.slaLabel.textContent).toBe('12h');
      expect(server.countOf('GET', '/api/gitlab/status')).toBe(1);
      expect(regions.health.lines.innerHTML).toContain('Authenticated · @damien');
    });

    it('unknown stored tab: opens the overview', async () => {
      const { regions, body, shell } = await startedShell({
        stored: { 'review-flow-active-tab': '/repos/gone' },
      });

      expect(shell.ports.projectSelection.current()).toEqual({ kind: 'overview' });
      expect(regions.projectSwitcher.label.textContent).toBe('All projects');
      expect(body.classList.contains('overview-tab-active')).toBe(true);
    });

    it('project refused: shows the refusal in the footer', async () => {
      const server = fakeServer().answerJson('GET', API_PROJECT_CONFIG, {
        success: false,
        error: 'Missing fields: reviewSkill',
      });
      const { regions } = await startedShell({
        server,
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      expect(regions.projectSwitcher.configStatus.innerHTML).toContain(
        'Missing fields: reviewSkill',
      );
      expect(regions.projectSwitcher.configStatus.className).toBe('config-status error');
    });
  });

  describe('shell preferences and popovers', () => {
    it('toggle language: stores fr, saves it on the server and renders the shell in french', async () => {
      const { page, server, regions, root } = await startedShell();

      page.clickAction('toggle-language');
      await flushPendingWork();

      expect(server.requests.find((request) => request.method === 'POST')).toEqual({
        method: 'POST',
        url: '/api/settings/language',
        body: { language: 'fr' },
      });
      expect(regions.navigation.nav.innerHTML).toContain('Équipe');
      expect(root.getAttribute('lang')).toBe('fr');
    });

    it('server language wins: renders the shell in the server language', async () => {
      const server = fakeServer().answerJson('GET', '/api/settings', { language: 'fr' });
      const { regions } = await startedShell({ server, stored: { 'review-flow-language': 'en' } });

      expect(regions.navigation.nav.innerHTML).toContain('Équipe');
      expect(regions.health.connectionMode.textContent).toBe('Mis à jour toutes les 5 s');
    });

    it('text size: cycles to large', async () => {
      const { page, regions, root } = await startedShell();

      page.clickAction('cycle-text-size');

      expect(root.dataset.textSize).toBe('large');
      expect(regions.chrome.textSizeSlot.innerHTML).toContain('115%');
    });

    it('popovers: opening the capacity popover closes the health popover; a click outside closes all', async () => {
      const { regions, page } = await startedShell();
      regions.health.health.clickAction('toggle-health');
      const healthOpened = !regions.health.popover.hidden;

      regions.capacity.wrap.clickAction('toggle-capacity');
      const capacityOpened = !regions.capacity.popover.hidden;
      const healthClosedByCapacity = regions.health.popover.hidden;
      page.clickWithin([]);

      expect([healthOpened, capacityOpened, healthClosedByCapacity]).toEqual([true, true, true]);
      expect(regions.capacity.popover.hidden).toBe(true);
    });
  });

  describe('system health and realtime link', () => {
    it('engine down: degrades the pill and shows the remediation', async () => {
      const server = fakeServer().answerJson('GET', '/api/ai-engine/status', {
        available: false,
        statusLabel: 'Not authenticated',
        remediation: 'claude login',
      });
      const { regions } = await startedShell({ server });

      expect(regions.health.pill.innerHTML).toContain('Something is down');
      expect(regions.health.aiEngineNotice.classList.contains('hidden')).toBe(false);
      expect(regions.health.remediation.textContent).toBe('claude login');
    });

    it('live link: reads WebSocket connected while the socket is open', async () => {
      const { realtimeClient, regions } = await startedShell();

      realtimeClient.changeConnection('open');

      expect(regions.health.connectionMode.textContent).toBe('WebSocket connected');
      expect(regions.health.pill.innerHTML).toContain('System OK');
    });

    it('offline: reads Server unreachable when the socket is closed and the status fails', async () => {
      const { realtimeClient, regions, server, scheduler } = await startedShell();
      realtimeClient.changeConnection('closed');
      server.fail('GET', '/api/status');

      scheduler.advanceBy(5000);
      await flushPendingWork();

      expect(regions.health.connectionMode.textContent).toBe('Server unreachable');
      expect(regions.health.pill.innerHTML).toContain('Something is down');
    });

    it('version available: offers the update and shows the version line', async () => {
      const server = fakeServer().answerJson(
        'GET',
        '/api/status',
        new StatusPayloadBuilder().withVersion('4.0.1').withUpdateAvailable('4.1.0').build(),
      );
      const { regions } = await startedShell({ server });

      expect(regions.versionUpdate.updateArea.innerHTML).toContain('Update to v4.1.0');
      expect(regions.health.lines.innerHTML).toContain('v4.0.1 · 4.1.0 available');
      expect(regions.health.footerVersion.textContent).toBe('v4.0.1');
    });

    it('update started: reloads the page once the server answers again', async () => {
      const server = fakeServer()
        .answerJson(
          'GET',
          '/api/status',
          new StatusPayloadBuilder().withUpdateAvailable('4.1.0').build(),
        )
        .answerJson('POST', '/api/version/update', { status: 'started' })
        .answerJson('GET', '/health', { status: 'ok' });
      const { regions, scheduler, pageControl } = await startedShell({ server });

      regions.versionUpdate.popover.clickAction('trigger-version-update');
      await flushPendingWork();
      const toast = regions.toasts.innerHTML;
      scheduler.advanceBy(5000);
      await flushPendingWork();

      expect(toast).toContain('Restarting server...');
      expect(pageControl.reloadCount).toBe(1);
    });
  });

  describe('capacity, notifications, logs', () => {
    it('capacity: shows the overview capacity and the queued reviews', async () => {
      const server = fakeServer().answerJson(
        'GET',
        '/api/status',
        new StatusPayloadBuilder().withActiveJobs(new ReviewJobPayloadBuilder().build()).build(),
      );
      const { regions } = await startedShell({ server });

      expect(regions.capacity.badgeSlot.innerHTML).toContain(
        '<strong>1</strong>/2 · <span class="header-capacity-queued">1</span>',
      );
    });

    it('review started: toasts and raises a desktop notification, but not for the first snapshot', async () => {
      const { realtimeClient, regions, desktopNotifier } = await startedShell();
      const firstSnapshotToast = regions.toasts.innerHTML;

      realtimeClient.emit({
        type: 'state',
        activeReviews: [new ReviewJobPayloadBuilder().withMergeRequest(42).running().build()],
        recentReviews: [],
      });

      expect(firstSnapshotToast).toBe('');
      expect(regions.toasts.innerHTML).toContain('Review started for !42');
      expect(desktopNotifier.shown).toHaveLength(1);
    });

    it('logs: opens the sheet with the logs newest first and the error count', async () => {
      const server = fakeServer().answerJson('GET', '/api/logs', {
        logs: [
          { timestamp: '2026-12-02T10:00:00.000Z', level: 'error', message: 'Claude crashed' },
          { timestamp: '2026-12-02T10:01:00.000Z', level: 'info', message: 'Review queued' },
        ],
      });
      const { page, regions, realtimeClient, logList } = await startedShell({ server });

      page.clickAction('toggle-logs');
      await flushPendingWork();
      realtimeClient.emit({ type: 'log', log: { level: 'info', message: 'Followup started' } });

      expect(regions.logs.sheet.classList.contains('open')).toBe(true);
      expect(regions.logs.content.innerHTML).toContain('1 errors');
      expect(regions.logs.content.innerHTML.indexOf('Review queued')).toBeLessThan(
        regions.logs.content.innerHTML.indexOf('Claude crashed'),
      );
      expect(logList.innerHTML).toContain('Followup started');
    });
  });

  describe('loading indicator and session metrics', () => {
    it('first load: shows the indicator 260 ms after a slow first status load', async () => {
      let answerStatus: (response: Response) => void = () => {};
      const server = fakeServer().answer(
        'GET',
        '/api/status',
        () =>
          new Promise<Response>((resolve) => {
            answerStatus = resolve;
          }),
      );
      const { scheduler, regions } = await startedShell({ server });

      scheduler.advanceBy(260);
      const shownWhileLoading = !regions.dataLoading.indicator.classList.contains('hidden');
      answerStatus(Response.json(new StatusPayloadBuilder().build()));
      await flushPendingWork();
      scheduler.advanceBy(420);

      expect(shownWhileLoading).toBe(true);
      expect(regions.dataLoading.label.textContent).toBe('Syncing dashboard data...');
      expect(regions.dataLoading.indicator.classList.contains('hidden')).toBe(true);
    });

    it('quiet refresh: refreshes the status without indicator once loaded', async () => {
      const { scheduler, regions } = await startedShell();

      scheduler.advanceBy(5000 + 300);

      expect(regions.dataLoading.indicator.classList.contains('hidden')).toBe(true);
    });

    it('session metrics: counts the approvals and parks reported by the views', async () => {
      const { shell, regions } = await startedShell();

      shell.ports.sessionActivity.trackAction('approve');
      shell.ports.sessionActivity.trackAction('park');

      expect(regions.sessionMetrics.innerHTML).toBe(
        'Session: <strong class="tone-ok">1</strong> approved · <strong class="tone-warn">1</strong> parked',
      );
    });
  });

  describe('view slots', () => {
    it('slots: mounts every slot once with the shell ports and merges its translations', async () => {
      const mountedWith: ShellPorts[] = [];
      const reviewQueueSlot: ViewSlot = {
        translations: [
          { en: { 'reviewQueue.title': 'Queue' }, fr: { 'reviewQueue.title': 'File' } },
        ],
        mount: (ports) => {
          mountedWith.push(ports);
          ports.navigationBadges.publish({ queue: 3 });
          ports.notifier.notify(ports.translator.translate('reviewQueue.title'), 'info');
          return () => {};
        },
      };
      const { regions } = await startedShell({ slots: [reviewQueueSlot, placeholderViewSlot()] });

      expect(mountedWith).toHaveLength(1);
      expect(regions.navigation.nav.innerHTML).toContain('Reviews<span class="count">3</span>');
      expect(regions.toasts.innerHTML).toContain('<span>Queue</span>');
    });

    it('slots: hand the selected project to the views as soon as it is loaded', async () => {
      const selections: string[] = [];
      const projectAwareSlot: ViewSlot = {
        translations: [],
        mount: (ports) =>
          ports.projectSelection.subscribe((selection) =>
            selections.push(
              selection.kind === 'project' ? `${selection.path}:${selection.status}` : 'overview',
            ),
          ),
      };

      await startedShell({
        slots: [projectAwareSlot],
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      expect(selections).toEqual(['/repos/api:loading', '/repos/api:loaded']);
    });
  });

  it('french shell: names the views in french', async () => {
    const { regions } = await startedShell({ language: 'fr' });

    expect(regions.navigation.nav.innerHTML).toContain('>Tribunal<');
    expect(regions.navigation.nav.innerHTML).toContain('>Équipe<');
    expect(regions.chrome.settingsLabel.textContent).toBe('Paramètres');
  });

  it('unmount: stops the polls and the realtime subscriptions', async () => {
    const { shell, scheduler, server, realtimeClient } = await startedShell();

    shell.unmount();
    scheduler.advanceBy(20000);
    await flushPendingWork();

    expect(server.countOf('GET', '/api/status')).toBe(1);
    expect(realtimeClient.subscriberCount('state')).toBe(0);
  });
});
