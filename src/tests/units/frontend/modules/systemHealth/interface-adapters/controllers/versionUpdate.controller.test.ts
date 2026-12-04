import { composeSystemHealth } from '@/frontend/modules/systemHealth/systemHealth.composition.js';
import { systemHealthTranslations } from '@/frontend/modules/systemHealth/systemHealth.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ServerStatusReport } from '@/frontend/shared/shell/serverStatusFeed.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { PublishedWorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';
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

const OUTDATED: ServerStatusReport = {
  kind: 'reachable',
  version: { current: '4.0.1', latest: '4.1.0', updateAvailable: true },
};

function mountedUpdate() {
  const server = new FakeHttpServer();
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [systemHealthTranslations]);
  const language = new LanguageSwitch(translator);
  const serverStatus = new ObservableValue<ServerStatusReport>({ kind: 'pending' });
  const notifier = new RecordingNotifier();
  const clipboard = new RecordingClipboard();
  const pageControl = new RecordingPageControl();
  const module = composeSystemHealth({
    httpClient: server.httpClient(),
    realtimeClient: new FakeRealtimeClient(),
    scheduler,
    translator,
    language,
    serverStatus,
    projectSelection: new ObservableValue<ProjectSelection>({ kind: 'overview' }),
    worktreeHealth: new PublishedWorktreeHealth(),
    popovers: new ShellPopovers(),
    notifier,
    clipboard,
    pageControl,
    icons: new CountingIconRenderer(),
  });
  const regions = {
    popover: new FakeShellElement('popover'),
    updateArea: new FakeShellElement(),
    manualUpdate: new FakeShellElement(),
  };
  module.versionUpdateController.mount(regions);
  return { server, scheduler, language, serverStatus, notifier, clipboard, pageControl, regions };
}

describe('VersionUpdateController', () => {
  it('checks for updates and toasts when already up to date', async () => {
    const { server, regions, notifier } = mountedUpdate();
    server.answerJson('GET', '/api/version/check', {
      currentVersion: '4.0.1',
      latestVersion: '4.0.1',
      updateAvailable: false,
    });

    regions.popover.clickAction('check-for-updates');
    const whileChecking = regions.updateArea.innerHTML;
    await flushPendingWork();

    expect(whileChecking).toContain('Checking...');
    expect(whileChecking).toContain(' disabled>');
    expect(regions.updateArea.innerHTML).toContain('<span>Check updates</span>');
    expect(notifier.notifications).toEqual([
      { message: 'Up to date', tone: 'success', options: {} },
    ]);
  });

  it('offers the update found by a check, and toasts a failed check', async () => {
    const { server, regions, notifier } = mountedUpdate();
    server.answerJson('GET', '/api/version/check', {
      currentVersion: '4.0.1',
      latestVersion: '4.1.0',
      updateAvailable: true,
    });
    regions.popover.clickAction('check-for-updates');
    await flushPendingWork();
    const offered = regions.updateArea.innerHTML;
    server.fail('GET', '/api/version/check');

    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();

    expect(offered).toContain('Update to v4.1.0');
    expect(notifier.messages()).toEqual(['Update failed']);
  });

  it('reloads the page once the restarted server answers', async () => {
    const { server, scheduler, serverStatus, regions, notifier, pageControl } = mountedUpdate();
    serverStatus.set(OUTDATED);
    server.answerJson('POST', '/api/version/update', { status: 'started' });

    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();
    const whileRestarting = regions.updateArea.innerHTML;
    scheduler.advanceBy(5000);
    await flushPendingWork();
    const reloadsWhileDown = pageControl.reloadCount;
    server.answerJson('GET', '/health', { status: 'ok' });
    scheduler.advanceBy(2000);
    await flushPendingWork();
    scheduler.advanceBy(2000);
    await flushPendingWork();

    expect(whileRestarting).toContain('Restarting server...');
    expect(notifier.notifications[0]).toMatchObject({
      message: 'Restarting server...',
      tone: 'info',
    });
    expect(reloadsWhileDown).toBe(0);
    expect(pageControl.reloadCount).toBe(1);
  });

  it('stops waiting for the restart after 60 s', async () => {
    const { server, scheduler, serverStatus, regions } = mountedUpdate();
    serverStatus.set(OUTDATED);
    server.answerJson('POST', '/api/version/update', { status: 'started' });
    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();

    scheduler.advanceBy(3000 + 60000);
    await flushPendingWork();
    const healthChecks = server.countOf('GET', '/health');
    scheduler.advanceBy(10000);

    expect(server.countOf('GET', '/health')).toBe(healthChecks);
  });

  it('toggles the manual command on permission denied and copies it', async () => {
    const { server, serverStatus, regions, clipboard, notifier } = mountedUpdate();
    serverStatus.set(OUTDATED);
    server.answerJson(
      'POST',
      '/api/version/update',
      { status: 'permission-denied', command: 'npm i -g reviewflow' },
      403,
    );

    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();
    const shown = regions.manualUpdate.innerHTML;
    regions.popover.clickAction('copy-update-command');
    await flushPendingWork();
    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();

    expect(shown).toContain('<code>npm i -g reviewflow</code>');
    expect(clipboard.written).toEqual(['npm i -g reviewflow']);
    expect(notifier.messages()).toEqual(['Command copied!']);
    expect(regions.manualUpdate.innerHTML).toBe('');
  });

  it('toasts a refusal and a server error', async () => {
    const { server, serverStatus, regions, notifier } = mountedUpdate();
    serverStatus.set(OUTDATED);
    server.answerJson('POST', '/api/version/update', {
      status: 'refused',
      motive: { kind: 'reviews-in-progress', count: 2 },
    });
    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();
    server.answerJson('POST', '/api/version/update', { status: 'failed', error: 'disk full' });

    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();

    expect(notifier.messages()).toEqual([
      '2 reviews in progress. Try again once the reviews are done.',
      'disk full',
    ]);
    expect(regions.updateArea.innerHTML).toContain('<span>Update to v4.1.0</span>');
  });

  it('ignores a failed copy', async () => {
    const { server, serverStatus, regions, clipboard, notifier } = mountedUpdate();
    serverStatus.set(OUTDATED);
    server.answerJson('POST', '/api/version/update', { status: 'permission-denied', command: 'x' });
    clipboard.failure = new Error('denied');
    regions.popover.clickAction('trigger-version-update');
    await flushPendingWork();

    regions.popover.clickAction('copy-update-command');
    await flushPendingWork();

    expect(notifier.notifications).toEqual([]);
  });
});
