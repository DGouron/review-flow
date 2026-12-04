import { composeWorktrees } from '@/frontend/modules/worktrees/worktrees.composition.js';
import { worktreesTranslations } from '@/frontend/modules/worktrees/worktrees.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ReviewFilesChange } from '@/frontend/shared/shell/viewSlot.js';
import { PublishedWorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import { RecordingNotifier } from '@/tests/stubs/frontend/shellPorts.stub.js';
import { RecordingNavigationBadges } from '@/tests/stubs/frontend/worktreePool.stub.js';
import { RecordingWorktreePoolMotion } from '@/tests/stubs/frontend/worktreePoolMotion.stub.js';

const CLEANUP = { platform: 'gitlab', projectPath: 'acme/api', mrNumber: '42' };

function poolServer(): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson('GET', '/api/worktrees', new WorktreePoolBuilder().withDegradedWorktree().build())
    .answerJson('POST', '/api/worktrees/sweep', {})
    .answerJson('POST', '/api/worktrees/cleanup', { status: 'removed' });
}

function mountedWorktrees(server: FakeHttpServer = poolServer()) {
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [worktreesTranslations]);
  const language = new LanguageSwitch(translator);
  const navigation = new ObservableValue<ShellViewName>('queue');
  const navigationBadges = new RecordingNavigationBadges();
  const worktreeHealth = new PublishedWorktreeHealth();
  const motion = new RecordingWorktreePoolMotion();
  const root = new FakeViewRoot();
  const reviewFilesChanged = new IntentChannel<ReviewFilesChange>();
  const reviewFilesChanges: ReviewFilesChange[] = [];
  reviewFilesChanged.subscribe((change) => reviewFilesChanges.push(change));
  const unmount = composeWorktrees({
    httpClient: server.httpClient(),
    scheduler,
    translator,
    language,
    navigation,
    navigationBadges,
    worktreeHealth,
    notifier: new RecordingNotifier(),
    reviewJobs: new ObservableValue<ReviewJobsSnapshot>({ activeReviews: [], recentReviews: [] }),
    motion,
    intents: { reviewFilesChanged },
  }).mount(root);
  return {
    server,
    scheduler,
    language,
    navigation,
    navigationBadges,
    worktreeHealth,
    motion,
    root,
    reviewFilesChanges,
    unmount,
  };
}

describe('WorktreePoolController', () => {
  it('reveals the first pool and publishes its badge and health', async () => {
    const { motion, navigationBadges, worktreeHealth, root } = mountedWorktrees();

    await flushPendingWork();

    expect(root.innerHTML).toContain('class="worktree-row"');
    expect(motion.revealCount).toBe(1);
    expect(motion.flashedMetrics).toEqual([]);
    expect(navigationBadges.published).toEqual([{ worktrees: 2 }]);
    expect(worktreeHealth.current()).toEqual({
      activeCount: 1,
      totalSizeBytes: 780_976_128,
      degradedCount: 1,
    });
  });

  it('shows nothing before the first answer', () => {
    const { root } = mountedWorktrees();

    expect(root.innerHTML).toBe('');
  });

  it('ignores a sweep click while a sweep runs', async () => {
    let finishSweep: (response: Response) => void = () => {};
    const server = poolServer().answer(
      'POST',
      '/api/worktrees/sweep',
      () => new Promise<Response>((resolve) => (finishSweep = resolve)),
    );
    const { root } = mountedWorktrees(server);
    await flushPendingWork();

    root.clickAction('sweep');
    root.clickAction('sweep');
    finishSweep(Response.json({}));
    await flushPendingWork();

    expect(server.countOf('POST', '/api/worktrees/sweep')).toBe(1);
  });

  it('shows no flash when the sweep cannot reach the server', async () => {
    const server = poolServer().fail('POST', '/api/worktrees/sweep');
    const { root } = mountedWorktrees(server);
    await flushPendingWork();

    root.clickAction('sweep');
    await flushPendingWork();

    expect(root.innerHTML).toContain('class="view-header-button is-primary" data-action="sweep"');
  });

  it('ignores a cleanup without identity and a second click on a cleanup in flight', async () => {
    let finishCleanup: (response: Response) => void = () => {};
    const server = poolServer().answer(
      'POST',
      '/api/worktrees/cleanup',
      () => new Promise<Response>((resolve) => (finishCleanup = resolve)),
    );
    const { root } = mountedWorktrees(server);
    await flushPendingWork();

    root.clickAction('force-cleanup', { ...CLEANUP, platform: 'bitbucket' });
    root.clickAction('force-cleanup', { platform: 'gitlab', mrNumber: '42' });
    root.clickAction('force-cleanup', CLEANUP);
    root.clickAction('force-cleanup', CLEANUP);
    finishCleanup(Response.json({ status: 'removed' }));
    await flushPendingWork();

    expect(server.countOf('POST', '/api/worktrees/cleanup')).toBe(1);
  });

  it('a second purge click before 6 s purges at once and the disarm timer no longer fires', async () => {
    const server = poolServer().answerJson('POST', '/api/reviews/cleanup', {
      success: true,
      deletedCount: 1,
    });
    const { root, scheduler } = mountedWorktrees(server);
    await flushPendingWork();
    root.clickAction('purge-reports');
    await flushPendingWork();

    root.clickAction('purge-reports');
    await flushPendingWork();
    const fetchesAfterPurge = server.countOf('GET', '/api/worktrees');
    scheduler.advanceBy(4999);
    await flushPendingWork();

    expect(server.countOf('POST', '/api/reviews/cleanup')).toBe(1);
    expect(server.countOf('GET', '/api/worktrees')).toBe(fetchesAfterPurge);
  });

  it('tells the review queue its review files changed after a successful purge only', async () => {
    const purged = mountedWorktrees(
      poolServer().answerJson('POST', '/api/reviews/cleanup', { success: true, deletedCount: 2 }),
    );
    const refused = mountedWorktrees(
      poolServer().answerJson('POST', '/api/reviews/cleanup', { success: false }),
    );
    await flushPendingWork();

    for (const { root } of [purged, refused]) {
      root.clickAction('purge-reports');
      root.clickAction('purge-reports');
    }
    await flushPendingWork();

    expect(purged.reviewFilesChanges).toEqual([{ cause: 'reportsPurged' }]);
    expect(refused.reviewFilesChanges).toEqual([]);
  });

  it('reloads the pool on a language change once a pool was loaded', async () => {
    const failing = poolServer().fail('GET', '/api/worktrees');
    const beforeAnyPool = mountedWorktrees(failing);
    await flushPendingWork();
    beforeAnyPool.language.change('fr');
    await flushPendingWork();
    const loaded = mountedWorktrees();
    await flushPendingWork();

    loaded.language.change('fr');
    await flushPendingWork();

    expect(failing.countOf('GET', '/api/worktrees')).toBe(1);
    expect(loaded.server.countOf('GET', '/api/worktrees')).toBe(2);
    expect(loaded.root.innerHTML).toContain('Nettoyer maintenant');
  });

  it('stops polling and ignores late answers once unmounted', async () => {
    const { server, scheduler, root, unmount, navigationBadges } = mountedWorktrees();
    unmount();
    await flushPendingWork();

    scheduler.advanceBy(10_000);
    await flushPendingWork();

    expect(server.countOf('GET', '/api/worktrees')).toBe(1);
    expect(root.innerHTML).toBe('');
    expect(navigationBadges.published).toEqual([]);
    expect(root.listenerCount('click')).toBe(0);
  });
});
