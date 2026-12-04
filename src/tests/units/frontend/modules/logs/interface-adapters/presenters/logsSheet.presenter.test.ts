import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';
import { appendLog, countAlerts } from '@/frontend/modules/logs/entities/logEntry.js';
import { LogsSheetPresenter } from '@/frontend/modules/logs/interface-adapters/presenters/logsSheet.presenter.js';
import { logsTranslations } from '@/frontend/modules/logs/logs.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter(language: Language = 'en') {
  return new LogsSheetPresenter(new DictionaryTranslator(language, [logsTranslations]));
}

const TIMESTAMP = '2026-12-02T10:00:00.000Z';

describe('LogsSheetPresenter', () => {
  it('formats a line like the legacy log entry', () => {
    const viewModel = presenter().present({
      logs: [{ timestamp: TIMESTAMP, level: 'warn:<x>', message: 'Slow review', data: { ms: 12 } }],
      alertCount: 1,
    });

    expect(viewModel.alertBadge).toBe('1 errors');
    expect(viewModel.list.lines[0]).toEqual({
      time: new Date(TIMESTAMP).toLocaleTimeString('en-US'),
      levelClassName: 'log-level warn--x-',
      levelLabel: 'WARN:<X>',
      message: 'Slow review',
      data: '{\n  "ms": 12\n}',
    });
  });

  it('defaults the level to info, drops empty data and words the empty sheet in french', () => {
    const line = presenter('fr').present({
      logs: [{ timestamp: TIMESTAMP, level: null, message: 'ok', data: null }],
      alertCount: 0,
    });
    const empty = presenter('fr').present({ logs: [], alertCount: 0 });

    expect(line.list.lines[0]).toMatchObject({
      time: new Date(TIMESTAMP).toLocaleTimeString('fr-FR'),
      levelLabel: 'INFO',
      data: null,
    });
    expect(line.alertBadge).toBeNull();
    expect(empty.title).toBe('Logs récents');
    expect(empty.clearLabel).toBe('Vider les logs');
    expect(empty.list.emptyLabel).toBe('Aucun log');
  });
});

describe('log entries', () => {
  it('keeps the 200 newest and counts errors and warnings', () => {
    const line: LogEntry = { timestamp: TIMESTAMP, level: 'error', message: 'boom', data: null };
    const oldLogs = Array.from({ length: 200 }, (_, index) => ({ ...line, message: `${index}` }));

    const logs = appendLog(oldLogs, { ...line, level: 'warn', message: 'newest' });

    expect(logs).toHaveLength(200);
    expect(logs[0].message).toBe('1');
    expect(logs[199].message).toBe('newest');
    expect(countAlerts([...logs, { ...line, level: 'info' }])).toBe(200);
  });
});
