import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';
import type {
  LogLineViewModel,
  LogListViewModel,
  LogsSheetViewModel,
} from '@/frontend/modules/logs/interface-adapters/viewModels/logsSheet.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type LogsSheetInput = {
  readonly logs: readonly LogEntry[];
  /** Counted when the sheet opened: the legacy header keeps it until the sheet reopens. */
  readonly alertCount: number;
};

/** Legacy `renderLogsSheetContent` + `renderLog` (newest first, `formatLogTime`). */
export class LogsSheetPresenter implements Presenter<LogsSheetInput, LogsSheetViewModel> {
  constructor(private readonly translator: Translator) {}

  present(input: LogsSheetInput): LogsSheetViewModel {
    return {
      title: this.translator.translate('logs.title'),
      alertBadge:
        input.alertCount > 0
          ? this.translator.translate('logs.alertCount', { count: input.alertCount })
          : null,
      clearLabel: this.translator.translate('logs.clear'),
      list: this.presentList(input.logs),
    };
  }

  presentList(logs: readonly LogEntry[]): LogListViewModel {
    return {
      lines: [...logs].reverse().map((log) => this.presentLine(log)),
      emptyLabel: logs.length === 0 ? this.translator.translate('logs.empty') : null,
    };
  }

  private presentLine(log: LogEntry): LogLineViewModel {
    const level = log.level ?? 'info';
    const locale = this.translator.language() === 'fr' ? 'fr-FR' : 'en-US';
    return {
      time: new Date(log.timestamp ?? Number.NaN).toLocaleTimeString(locale),
      levelClassName: `log-level ${level.replace(/[^a-zA-Z0-9-]/g, '-')}`,
      levelLabel: level.toUpperCase(),
      message: log.message,
      data: log.data ? JSON.stringify(log.data, null, 2) : null,
    };
  }
}
