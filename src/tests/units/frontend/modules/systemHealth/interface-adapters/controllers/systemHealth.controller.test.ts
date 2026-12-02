import { composeSystemHealth } from '@/frontend/modules/systemHealth/systemHealth.composition.js';
import { systemHealthTranslations } from '@/frontend/modules/systemHealth/systemHealth.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ServerStatusReport } from '@/frontend/shared/shell/serverStatusFeed.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { PublishedWorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingNotifier,
  RecordingPageControl,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

const ENGINE_OK = { available: true, statusLabel: 'Claude Code 2.1', remediation: null };

function healthRegions() {
  return {
    health: new FakeShellElement('health'),
    pill: new FakeShellElement('pill'),
    popover: new FakeShellElement('popover'),
    popoverTitle: new FakeShellElement(),
    versionTag: new FakeShellElement(),
    lines: new FakeShellElement(),
    recheckButton: new FakeShellElement(),
    aiEngineNotice: new FakeShellElement('notice notice-danger hidden'),
    aiEngineNoticeTitle: new FakeShellElement(),
    aiEngineNoticeInstruction: new FakeShellElement(),
    aiEngineNoticeReload: new FakeShellElement(),
    remediation: new FakeShellElement(),
    platformNotice: new FakeShellElement('notice notice-danger hidden'),
    platformNoticeTitle: new FakeShellElement(),
    platformInstructions: new FakeShellElement(),
    connectionIndicator: new FakeShellElement(),
    connectionDot: new FakeShellElement('dot dot-checking'),
    connectionMode: new FakeShellElement(),
    footerVersion: new FakeShellElement(),
  };
}

function mountedHealth() {
  const server = new FakeHttpServer()
    .answerJson('GET', '/api/ai-engine/status', ENGINE_OK)
    .answerJson('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi', ENGINE_OK)
    .answerJson('GET', '/api/gitlab/status', {
      available: true,
      authenticated: true,
      username: 'damien',
    });
  const realtimeClient = new FakeRealtimeClient();
  const translator = new DictionaryTranslator('en', [systemHealthTranslations]);
  const language = new LanguageSwitch(translator);
  const serverStatus = new ObservableValue<ServerStatusReport>({ kind: 'pending' });
  const projectSelection = new ObservableValue<ProjectSelection>({ kind: 'overview' });
  const popovers = new ShellPopovers();
  const worktreeHealth = new PublishedWorktreeHealth();
  const module = composeSystemHealth({
    httpClient: server.httpClient(),
    realtimeClient,
    scheduler: new ManualScheduler(),
    translator,
    language,
    serverStatus,
    projectSelection,
    worktreeHealth,
    popovers,
    notifier: new RecordingNotifier(),
    clipboard: new RecordingClipboard(),
    pageControl: new RecordingPageControl(),
    icons: new CountingIconRenderer(),
  });
  const regions = healthRegions();
  const unmount = module.healthController.mount(regions);
  return {
    worktreeHealth,
    server,
    realtimeClient,
    language,
    serverStatus,
    projectSelection,
    popovers,
    module,
    regions,
    unmount,
  };
}

function loadedGitlabProject(origin: 'opened' | 'saved' = 'opened'): ProjectSelection {
  return {
    kind: 'project',
    path: '/repos/api',
    status: 'loaded',
    origin,
    config: new ProjectConfigBuilder().onGitlab().build(),
  };
}

describe('SystemHealthController', () => {
  it('checks the AI engine at start and shows a healthy pill once the socket is open', async () => {
    const { module, regions, realtimeClient } = mountedHealth();
    const pillWhileChecking = regions.pill.innerHTML;

    await module.healthController.start();
    realtimeClient.changeConnection('open');

    expect(pillWhileChecking).toContain('Checking…');
    expect(regions.pill.innerHTML).toContain('System OK');
    expect(regions.pill.dataset.tone).toBe('ok');
    expect(regions.lines.innerHTML).toContain('Claude Code 2.1');
    expect(regions.lines.innerHTML).toContain('Open a project to check it');
    expect(regions.connectionMode.textContent).toBe('WebSocket connected');
    expect(regions.connectionDot.className).toBe('dot dot-ok');
    expect(regions.connectionIndicator.dataset.state).toBe('websocket');
  });

  it('renders the worktree line each time the worktrees view publishes its pool', () => {
    const { worktreeHealth, regions } = mountedHealth();

    worktreeHealth.publish({ activeCount: 3, totalSizeBytes: 1024, degradedCount: 1 });

    expect(regions.lines.innerHTML).toContain('3 active · 1.0 KB · 1 in error');
  });

  it('shows the AI engine notice with its remediation when the engine is down', async () => {
    const { module, regions, server } = mountedHealth();
    server.answerJson('GET', '/api/ai-engine/status', {
      available: false,
      statusLabel: 'Not authenticated',
      remediation: 'claude login',
    });

    await module.healthController.start();

    expect(regions.aiEngineNotice.classList.contains('hidden')).toBe(false);
    expect(regions.remediation.textContent).toBe('claude login');
    expect(regions.pill.innerHTML).toContain('Something is down');
    expect(regions.lines.innerHTML).toContain('Not authenticated');
  });

  it('follows the status poll: version, footer version and offline link', async () => {
    const { serverStatus, regions } = mountedHealth();

    serverStatus.set({
      kind: 'reachable',
      version: { current: '4.0.1', latest: '4.1.0', updateAvailable: true },
    });
    const footerVersion = regions.footerVersion.textContent;
    const versionTag = regions.versionTag.textContent;
    serverStatus.set({ kind: 'unreachable' });

    expect(footerVersion).toBe('v4.0.1');
    expect(versionTag).toBe('v4.0.1');
    expect(regions.lines.innerHTML).toContain('v4.0.1 · 4.1.0 available');
    expect(regions.connectionMode.textContent).toBe('Server unreachable');
    expect(regions.connectionDot.className).toBe('dot dot-error');
  });

  it('checks the project engine and platform CLI once a GitLab project is loaded', async () => {
    const { projectSelection, regions, server } = mountedHealth();

    projectSelection.set(loadedGitlabProject());
    await flushPendingWork();

    expect(server.countOf('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi')).toBe(1);
    expect(server.countOf('GET', '/api/gitlab/status')).toBe(1);
    expect(regions.lines.innerHTML).toContain('GitLab CLI');
    expect(regions.lines.innerHTML).toContain('Authenticated · @damien');
    expect(regions.platformNotice.classList.contains('hidden')).toBe(true);
    expect(regions.platformNoticeTitle.innerHTML).toContain('GitLab CLI not authenticated');
    expect(regions.platformInstructions.innerHTML).toContain('glab auth login');
  });

  it('shows the login notice of an unauthenticated CLI, and hides it back on the overview', async () => {
    const { projectSelection, regions, server } = mountedHealth();
    server.answerJson('GET', '/api/gitlab/status', {
      available: true,
      authenticated: false,
      message: 'Not authenticated to GitLab',
    });
    projectSelection.set(loadedGitlabProject());
    await flushPendingWork();
    const shownForProject = !regions.platformNotice.classList.contains('hidden');

    projectSelection.set({ kind: 'overview' });

    expect(shownForProject).toBe(true);
    expect(regions.platformNotice.classList.contains('hidden')).toBe(true);
    expect(regions.lines.innerHTML).toContain('Open a project to check it');
  });

  it('toggles its popover and rechecks the engine on demand', async () => {
    const { regions, popovers, server } = mountedHealth();

    regions.health.clickAction('toggle-health');
    const openedHidden = regions.popover.hidden;
    regions.health.clickAction('recheck-claude');
    await flushPendingWork();
    popovers.closeAll();

    expect(openedHidden).toBe(false);
    expect(regions.pill.getAttribute('aria-expanded')).toBe('false');
    expect(regions.popover.hidden).toBe(true);
    expect(server.countOf('GET', '/api/ai-engine/status')).toBe(1);
  });

  it('reports a failed check and renders again in french, rechecking the platform', async () => {
    const { module, regions, server, language, projectSelection } = mountedHealth();
    projectSelection.set(loadedGitlabProject());
    await flushPendingWork();
    server.fail('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi');

    await module.healthController.start();
    language.change('fr');
    await flushPendingWork();

    expect(regions.lines.innerHTML).toContain('Erreur de vérification');
    expect(regions.aiEngineNoticeTitle.textContent).toBe('Moteur IA indisponible');
    expect(regions.connectionMode.textContent).toBe('Mis à jour toutes les 5 s');
    expect(server.countOf('GET', '/api/gitlab/status')).toBe(2);
  });

  it('rechecks only the engine after a settings save', async () => {
    const { projectSelection, server } = mountedHealth();
    projectSelection.set(loadedGitlabProject());
    await flushPendingWork();

    projectSelection.set(loadedGitlabProject('saved'));
    await flushPendingWork();

    expect(server.countOf('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi')).toBe(2);
    expect(server.countOf('GET', '/api/gitlab/status')).toBe(1);
  });

  it('stops following once unmounted', () => {
    const { regions, unmount, realtimeClient } = mountedHealth();

    unmount();
    realtimeClient.changeConnection('open');
    regions.health.clickAction('toggle-health');

    expect(regions.connectionMode.textContent).toBe('Updated every 5 s');
  });
});
