import { composeLogs } from '@/frontend/modules/logs/logs.composition.js';
import { logsTranslations } from '@/frontend/modules/logs/logs.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { CountingIconRenderer } from '@/tests/stubs/frontend/shellPorts.stub.js';

const INFO_LOG = { timestamp: '2026-12-02T10:00:00.000Z', level: 'info', message: 'Review queued' };
const ERROR_LOG = {
  timestamp: '2026-12-02T10:01:00.000Z',
  level: 'error',
  message: 'Claude crashed',
  data: { exitCode: 1 },
};

function mountedLogs() {
  const server = new FakeHttpServer().answerJson('GET', '/api/logs', {
    logs: [INFO_LOG, ERROR_LOG],
    count: 2,
  });
  const realtimeClient = new FakeRealtimeClient();
  const controller = composeLogs({
    httpClient: server.httpClient(),
    realtimeClient,
    translator: new DictionaryTranslator('en', [logsTranslations]),
    icons: new CountingIconRenderer(),
  });
  const logList = new FakeShellElement('sheet-logs-content');
  const regions = {
    page: new FakeShellElement(),
    sheet: new FakeShellElement('sheet-panel'),
    overlay: new FakeShellElement('sheet-overlay'),
    content: new FakeShellElement('sheet-content'),
    body: new FakeShellElement('shell'),
    logList: () => logList,
  };
  const unmount = controller.mount(regions);
  return { server, realtimeClient, regions, logList, unmount };
}

async function openLogs(regions: ReturnType<typeof mountedLogs>['regions']) {
  regions.page.clickAction('toggle-logs');
  await flushPendingWork();
}

describe('LogsSheetController', () => {
  it('opens the sheet with the logs newest first and the error count', async () => {
    const { regions } = mountedLogs();

    await openLogs(regions);

    expect(regions.sheet.classList.contains('open')).toBe(true);
    expect(regions.overlay.classList.contains('open')).toBe(true);
    expect(regions.body.styles.get('overflow')).toBe('hidden');
    expect(regions.content.innerHTML).toContain(
      '<span class="section-header badge-count">1 errors</span>',
    );
    expect(regions.content.innerHTML.indexOf('Claude crashed')).toBeLessThan(
      regions.content.innerHTML.indexOf('Review queued'),
    );
    expect(regions.content.innerHTML).toContain('<span class="log-level error">ERROR</span>');
    expect(regions.content.innerHTML).toContain('&quot;exitCode&quot;: 1');
  });

  it('opens with the known logs when the server cannot be reached', async () => {
    const { regions, server } = mountedLogs();
    server.fail('GET', '/api/logs');

    await openLogs(regions);

    expect(regions.sheet.classList.contains('open')).toBe(true);
    expect(regions.content.innerHTML).toContain('No logs');
  });

  it('lists realtime logs first while open, and clears them', async () => {
    const { regions, realtimeClient, logList } = mountedLogs();
    await openLogs(regions);

    realtimeClient.emit({ type: 'log', log: { ...INFO_LOG, message: 'Followup started' } });
    const afterLog = logList.innerHTML;
    regions.page.clickAction('clear-logs');

    expect(afterLog.indexOf('Followup started')).toBeLessThan(afterLog.indexOf('Claude crashed'));
    expect(logList.innerHTML).toBe('<div class="empty-state">No logs</div>');
  });

  it('closes on the logs button, the close action and Escape', async () => {
    const { regions } = mountedLogs();
    await openLogs(regions);
    await openLogs(regions);
    const closedByToggle = !regions.sheet.classList.contains('open');
    await openLogs(regions);
    regions.page.clickAction('close-mr-sheet');
    const closedByAction = !regions.sheet.classList.contains('open');
    await openLogs(regions);

    regions.page.pressKey('Escape');

    expect(closedByToggle).toBe(true);
    expect(closedByAction).toBe(true);
    expect(regions.sheet.classList.contains('open')).toBe(false);
    expect(regions.body.styles.get('overflow')).toBe('');
  });

  it('does not render realtime logs while closed', () => {
    const { realtimeClient, logList } = mountedLogs();

    realtimeClient.emit({ type: 'log', log: { ...INFO_LOG, message: 'line' } });

    expect(logList.innerHTML).toBe('');
  });

  it('stops listening once unmounted', () => {
    const { regions, unmount, realtimeClient } = mountedLogs();

    unmount();
    regions.page.clickAction('toggle-logs');

    expect(regions.sheet.classList.contains('open')).toBe(false);
    expect(realtimeClient.subscriberCount('log')).toBe(0);
  });
});
