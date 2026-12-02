import { APP_SHELL_TRANSLATIONS, mountAppShell } from '@/frontend/main/appShell.main.js';
import { composeMonitoring } from '@/frontend/modules/monitoring/monitoring.composition.js';
import { monitoringTranslations } from '@/frontend/modules/monitoring/monitoring.translations.js';
import { composeWorktrees } from '@/frontend/modules/worktrees/worktrees.composition.js';
import { worktreesTranslations } from '@/frontend/modules/worktrees/worktrees.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { MonitoringSnapshotBuilder } from '@/tests/builders/frontend/monitoringSnapshot.builder.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { StatusPayloadBuilder } from '@/tests/builders/frontend/statusPayload.builder.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';
import { fakeAppShellPage } from '@/tests/helpers/frontend/fakeAppShellPage.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingDesktopNotifier,
  RecordingPageControl,
  RecordingVisualEffects,
} from '@/tests/stubs/frontend/shellPorts.stub.js';
import { RecordingWorktreePoolMotion } from '@/tests/stubs/frontend/worktreePoolMotion.stub.js';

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
        .build(),
    })
    .answerJson('GET', '/api/settings', { language: null })
    .answerJson('GET', '/api/ai-engine/status', { available: true, statusLabel: 'Claude Code 2.1' })
    .answerJson('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi', {
      available: true,
      statusLabel: 'Claude Code 2.1',
    })
    .answerJson('GET', '/api/gitlab/status', {
      available: true,
      authenticated: true,
      username: 'd',
    })
    .answerJson('GET', '/api/overview', { headerCapacity: { runningCount: 1, totalCapacity: 3 } })
    .answerJson('GET', '/api/worktrees', new WorktreePoolBuilder().build())
    .answerJson('GET', '/api/monitoring', new MonitoringSnapshotBuilder().withSession().build())
    .answerJson('POST', '/api/worktrees/sweep', { ranAt: '2026-12-02T10:00:00.000Z', removed: 1 })
    .answerJson('POST', '/api/worktrees/cleanup', { status: 'removed' })
    .answerJson('POST', '/api/reviews/cleanup', { success: true, deletedCount: 3 });
}

type PageOptions = {
  readonly server?: FakeHttpServer;
  readonly language?: Language;
  readonly stored?: Record<string, string>;
};

async function startedPage(options: PageOptions = {}) {
  const server = options.server ?? fakeServer();
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator(options.language ?? 'en', [
    ...APP_SHELL_TRANSLATIONS,
    worktreesTranslations,
    monitoringTranslations,
  ]);
  const page = fakeAppShellPage();
  const shell = mountAppShell(
    {
      httpClient: server.httpClient(),
      realtimeClient: new FakeRealtimeClient(),
      scheduler,
      translator,
      storage: new InMemoryStorage(options.stored ?? {}),
      icons: new CountingIconRenderer(),
      pageControl: new RecordingPageControl(),
      clipboard: new RecordingClipboard(),
      desktopNotifier: new RecordingDesktopNotifier(),
      effects: new RecordingVisualEffects(),
    },
    page.regions,
  );
  const { ports } = shell;
  const motion = new RecordingWorktreePoolMotion();
  const worktreeSection = new FakeViewRoot();
  composeWorktrees({ ...ports, motion }).mount(worktreeSection);
  const monitoring = {
    view: new FakeShellElement('view'),
    title: new FakeShellElement(),
    subtitle: new FakeShellElement(),
    refreshLabel: new FakeShellElement(),
    section: new FakeViewRoot(),
  };
  composeMonitoring(ports).mount(monitoring);
  shell.start();
  await flushPendingWork();
  const toasts = () => page.regions.toasts.innerHTML;
  return { server, scheduler, shell, ports, motion, worktreeSection, monitoring, toasts, ...page };
}

async function advance(scheduler: ManualScheduler, milliseconds: number): Promise<void> {
  scheduler.advanceBy(milliseconds);
  await flushPendingWork();
}

describe('SPEC-251 frontend worktrees and monitoring views', () => {
  describe('worktree pool loading', () => {
    it('pool loaded: renders the pool, publishes the nav badge and the health line', async () => {
      const { worktreeSection, regions } = await startedPage();

      expect(worktreeSection.innerHTML.match(/class="wt-counter"/g)).toHaveLength(5);
      expect(worktreeSection.innerHTML.match(/class="worktree-row"/g)).toHaveLength(2);
      expect(regions.navigation.nav.innerHTML).toContain('Worktrees<span class="count">2</span>');
      expect(regions.health.lines.innerHTML).toContain('1 active · 744.8 MB');
    });

    it('polling: fetches the pool again every 5 s whatever the view', async () => {
      const { server, scheduler } = await startedPage();
      const before = server.countOf('GET', '/api/worktrees');

      await advance(scheduler, 5000);

      expect(server.countOf('GET', '/api/worktrees')).toBe(before + 1);
    });

    it('view shown: fetches the pool and reveals it', async () => {
      const { server, ports, motion } = await startedPage();
      const before = server.countOf('GET', '/api/worktrees');
      const revealsBefore = motion.revealCount;

      ports.navigation.show('worktrees');
      await flushPendingWork();

      expect(server.countOf('GET', '/api/worktrees')).toBe(before + 1);
      expect(motion.revealCount).toBe(revealsBefore + 1);
    });

    it('load failure first: shows the loading error', async () => {
      const server = fakeServer().answerJson('GET', '/api/worktrees', { error: 'x' }, 503);

      const { worktreeSection } = await startedPage({ server });

      expect(worktreeSection.innerHTML).toBe('<div class="card queue-empty">Loading error</div>');
    });

    it('load failure later: keeps the pool shown', async () => {
      const { server, scheduler, worktreeSection } = await startedPage();
      server.fail('GET', '/api/worktrees');

      await advance(scheduler, 5000);

      expect(worktreeSection.innerHTML).toContain('class="worktree-row"');
    });
  });

  describe('worktree pool view', () => {
    it('empty pool: says so', async () => {
      const server = fakeServer().answerJson(
        'GET',
        '/api/worktrees',
        new WorktreePoolBuilder().empty().build(),
      );

      const { worktreeSection } = await startedPage({ server });

      expect(worktreeSection.innerHTML).toContain(
        'No worktree on disk. The next review creates one.',
      );
    });

    it('review title: names the row after the active review subject', async () => {
      const server = fakeServer().answerJson(
        'GET',
        '/api/status',
        new StatusPayloadBuilder().withActiveJobs(new ReviewJobPayloadBuilder().build()).build(),
      );

      const { worktreeSection, scheduler } = await startedPage({ server });
      await advance(scheduler, 5000);

      expect(worktreeSection.innerHTML).toContain(
        '<span class="mr-number mono">!42</span><span class="worktree-subject">Add rate limiting</span>',
      );
    });

    it('degraded: lists it with a forced cleanup and warns the health pill', async () => {
      const server = fakeServer().answerJson(
        'GET',
        '/api/worktrees',
        new WorktreePoolBuilder().withDegradedWorktree().build(),
      );

      const { worktreeSection, regions } = await startedPage({ server });

      expect(worktreeSection.innerHTML).toContain('1 worktree(s) in error');
      expect(worktreeSection.innerHTML).toContain('data-action="force-cleanup"');
      expect(worktreeSection.innerHTML).not.toContain('No worktree in error');
      expect(regions.health.lines.innerHTML).toContain('1 active · 744.8 MB · 1 in error');
    });
  });

  describe('worktree actions', () => {
    it('sweep: posts the sweep, reads Sweeping… while it runs, then reloads the pool', async () => {
      const { server, worktreeSection } = await startedPage();
      const before = server.countOf('GET', '/api/worktrees');

      worktreeSection.clickAction('sweep');
      const whileRunning = worktreeSection.innerHTML;
      await flushPendingWork();

      expect(server.countOf('POST', '/api/worktrees/sweep')).toBe(1);
      expect(whileRunning).toContain('worktree-sweep-pending');
      expect(whileRunning).toContain('Sweeping…');
      expect(worktreeSection.innerHTML).toContain('Sweep now');
      expect(server.countOf('GET', '/api/worktrees')).toBe(before + 1);
    });

    it('sweep conflict: flashes the button for 1.2 s', async () => {
      const server = fakeServer().answerJson('POST', '/api/worktrees/sweep', {}, 409);
      const { worktreeSection, scheduler } = await startedPage({ server });

      worktreeSection.clickAction('sweep');
      await flushPendingWork();
      const flashed = worktreeSection.innerHTML;
      await advance(scheduler, 1200);

      expect(flashed).toContain('worktree-sweep-conflict');
      expect(worktreeSection.innerHTML).not.toContain('worktree-sweep-conflict');
    });

    it('cleanup: posts the worktree identity and reloads the pool', async () => {
      const { server, worktreeSection } = await startedPage();

      worktreeSection.clickAction('force-cleanup', {
        platform: 'gitlab',
        projectPath: 'acme/api',
        mrNumber: '42',
      });
      await flushPendingWork();

      expect(server.requests.find((request) => request.url === '/api/worktrees/cleanup')).toEqual({
        method: 'POST',
        url: '/api/worktrees/cleanup',
        body: { platform: 'gitlab', projectPath: 'acme/api', mrNumber: 42 },
      });
    });

    it('cleanup refused: flashes its button for 1.2 s', async () => {
      const server = fakeServer()
        .answerJson(
          'GET',
          '/api/worktrees',
          new WorktreePoolBuilder().withDegradedWorktree().build(),
        )
        .answerJson('POST', '/api/worktrees/cleanup', { error: 'cleanup-in-progress' }, 409);
      const { worktreeSection, scheduler } = await startedPage({ server });

      worktreeSection.clickAction('force-cleanup', {
        platform: 'gitlab',
        projectPath: 'acme/api',
        mrNumber: '42',
      });
      await flushPendingWork();
      const flashed = worktreeSection.innerHTML;
      await advance(scheduler, 1200);

      expect(flashed).toContain('class="btn worktree-cleanup-failed"');
      expect(worktreeSection.innerHTML).not.toContain('worktree-cleanup-failed');
    });

    it('purge arm: asks for a confirmation for 6 s', async () => {
      const { worktreeSection, scheduler } = await startedPage();

      worktreeSection.clickAction('purge-reports');
      await flushPendingWork();
      const armed = worktreeSection.innerHTML;
      await advance(scheduler, 6000);

      expect(armed).toContain(
        'class="view-header-button is-armed" data-action="purge-reports">Confirm the purge',
      );
      expect(worktreeSection.innerHTML).toContain('Purge old reports');
    });

    it('purge: a confirmed purge toasts the deleted reports', async () => {
      const { server, worktreeSection, toasts } = await startedPage();

      worktreeSection.clickAction('purge-reports');
      await flushPendingWork();
      worktreeSection.clickAction('purge-reports');
      await flushPendingWork();

      expect(server.countOf('POST', '/api/reviews/cleanup')).toBe(1);
      expect(toasts()).toContain('3 report(s) deleted');
    });

    it('purge failed: toasts the failure', async () => {
      const server = fakeServer().fail('POST', '/api/reviews/cleanup');
      const { worktreeSection, toasts } = await startedPage({ server });

      worktreeSection.clickAction('purge-reports');
      await flushPendingWork();
      worktreeSection.clickAction('purge-reports');
      await flushPendingWork();

      expect(toasts()).toContain('The purge failed');
    });
  });

  describe('worktree animations', () => {
    it('changed counters: flashes the counters whose count changed', async () => {
      const { server, scheduler, motion } = await startedPage();
      server.answerJson(
        'GET',
        '/api/worktrees',
        new WorktreePoolBuilder().withActiveCount(2).build(),
      );

      await advance(scheduler, 5000);

      expect(motion.flashedMetrics).toEqual([['active']]);
    });
  });

  describe('monitoring view', () => {
    it('monitoring hidden: does not poll and reads Measuring…', async () => {
      const { server, scheduler, monitoring } = await startedPage();

      await advance(scheduler, 10_000);

      expect(server.countOf('GET', '/api/monitoring')).toBe(0);
      expect(monitoring.section.innerHTML).toBe('<div class="queue-empty">Measuring…</div>');
    });

    it('monitoring shown: loads at once, then every 5 s', async () => {
      const { server, scheduler, ports, monitoring } = await startedPage();

      ports.navigation.show('monitoring');
      await flushPendingWork();
      const firstLoad = server.countOf('GET', '/api/monitoring');
      await advance(scheduler, 5000);

      expect(firstLoad).toBe(1);
      expect(server.countOf('GET', '/api/monitoring')).toBe(2);
      expect(monitoring.section.innerHTML).toContain('Operational');
    });

    it('monitoring left: stops polling', async () => {
      const { server, scheduler, ports } = await startedPage();
      ports.navigation.show('monitoring');
      await flushPendingWork();

      ports.navigation.show('queue');
      await advance(scheduler, 15_000);

      expect(server.countOf('GET', '/api/monitoring')).toBe(1);
    });

    it('monitoring offline first: says the server is unreachable', async () => {
      const server = fakeServer().fail('GET', '/api/monitoring');
      const { ports, monitoring } = await startedPage({ server });

      ports.navigation.show('monitoring');
      await flushPendingWork();

      expect(monitoring.section.innerHTML).toBe(
        '<div class="queue-empty">Server unreachable: the measures are no longer refreshed.</div>',
      );
    });

    it('monitoring offline later: shows the notice above the last snapshot', async () => {
      const { server, scheduler, ports, monitoring } = await startedPage();
      ports.navigation.show('monitoring');
      await flushPendingWork();
      server.fail('GET', '/api/monitoring');

      await advance(scheduler, 5000);

      expect(monitoring.section.innerHTML).toMatch(
        /^<div class="queue-empty">Server unreachable: the measures are no longer refreshed\.<\/div><div class="mon-cards">/,
      );
    });

    it('monitoring refresh: the refresh button loads the snapshot', async () => {
      const { server, monitoring } = await startedPage();

      monitoring.view.clickAction('refresh-monitoring');
      await flushPendingWork();

      expect(server.countOf('GET', '/api/monitoring')).toBe(1);
    });

    it('session title: counts the sessions, names the project engine and the concurrency limit', async () => {
      const { ports, monitoring } = await startedPage({
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      ports.navigation.show('monitoring');
      await flushPendingWork();

      expect(monitoring.section.innerHTML).toContain('Active AI sessions (1 · Anthropic / opus-4)');
      expect(monitoring.section.innerHTML).toContain('Concurrency limit: 3');
    });

    it('French: renders the header and the snapshot in French', async () => {
      const { ports, monitoring } = await startedPage({ language: 'fr' });

      ports.navigation.show('monitoring');
      await flushPendingWork();

      expect(monitoring.title.textContent).toBe('Monitoring');
      expect(monitoring.refreshLabel.textContent).toBe('Rafraîchir');
      expect(monitoring.section.innerHTML).toContain('Serveur');
      expect(monitoring.section.innerHTML).toContain('Sessions IA actives');
    });
  });
});
