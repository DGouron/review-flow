import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';
import { appendLog, countAlerts } from '@/frontend/modules/logs/entities/logEntry.js';
import type { LogStreamGateway } from '@/frontend/modules/logs/entities/logs.gateway.js';
import type { LogsSheetPresenter } from '@/frontend/modules/logs/interface-adapters/presenters/logsSheet.presenter.js';
import {
  logListView,
  logsSheetView,
} from '@/frontend/modules/logs/interface-adapters/views/logsSheet.view.js';
import type { LoadLogsUseCase } from '@/frontend/modules/logs/usecases/loadLogs.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type {
  ActionRoot,
  DelegatedEvent,
  ViewTarget,
} from '@/frontend/shared/foundation/domSeam.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';

export type LogsSheetRegions = {
  /** The page: the logs button, the sheet buttons, the overlay and `Escape`. */
  readonly page: ActionRoot;
  readonly sheet: ShellElement;
  readonly overlay: ShellElement;
  readonly content: ShellElement;
  readonly body: ShellElement;
  /** The `.sheet-logs-content` list rendered inside the sheet, looked up on each update. */
  readonly logList: () => ViewTarget | null;
};

export type LogsSheetControllerDependencies = {
  loadLogs: LoadLogsUseCase;
  logStream: LogStreamGateway;
  presenter: LogsSheetPresenter;
  icons: IconRenderer;
};

/**
 * Legacy `toggleLogs`, `closeMrSheet`, `handleLogMessage`, `clearLogs`. The logs share `#mr-sheet`
 * with the merge request sheet: closing it (button, overlay, `Escape`) belongs to the shell.
 */
export class LogsSheetController {
  private logs: readonly LogEntry[] = [];
  private logsVisible = false;

  constructor(private readonly dependencies: LogsSheetControllerDependencies) {}

  mount(regions: LogsSheetRegions): () => void {
    const closeOnEscape = (event: DelegatedEvent): void => {
      if (keyOf(event) === 'Escape') this.closeSheet(regions);
    };
    regions.page.addEventListener('keydown', closeOnEscape);
    const stops = [
      this.dependencies.logStream.onLog((entry) => {
        this.logs = appendLog(this.logs, entry);
        this.renderList(regions);
      }),
      delegateActions(regions.page, 'click', {
        'toggle-logs': () => void this.toggle(regions),
        'close-mr-sheet': () => this.closeSheet(regions),
        'clear-logs': () => {
          this.logs = [];
          this.renderList(regions);
        },
      }),
      () => regions.page.removeEventListener('keydown', closeOnEscape),
    ];
    return () => stops.forEach((stop) => stop());
  }

  private async toggle(regions: LogsSheetRegions): Promise<void> {
    if (regions.sheet.classList.contains('open') && this.logsVisible) {
      this.closeSheet(regions);
      return;
    }
    this.logsVisible = true;
    this.logs = (await this.dependencies.loadLogs.execute()) ?? this.logs;
    regions.content.innerHTML = logsSheetView(
      this.dependencies.presenter.present({ logs: this.logs, alertCount: countAlerts(this.logs) }),
    ).toString();
    regions.overlay.classList.add('open');
    regions.sheet.classList.add('open');
    regions.body.style.setProperty('overflow', 'hidden');
    this.dependencies.icons.refresh();
  }

  private closeSheet(regions: LogsSheetRegions): void {
    regions.overlay.classList.remove('open');
    regions.sheet.classList.remove('open');
    regions.body.style.setProperty('overflow', '');
    this.logsVisible = false;
  }

  private renderList(regions: LogsSheetRegions): void {
    const list = regions.logList();
    if (!list || !this.logsVisible) return;
    list.innerHTML = logListView(this.dependencies.presenter.presentList(this.logs)).toString();
  }
}
