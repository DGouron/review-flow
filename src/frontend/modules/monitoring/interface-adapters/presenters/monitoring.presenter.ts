import type {
  HostUsage,
  MonitoringScreen,
  MonitoringSnapshot,
  ProcessUsage,
  ReviewSessions,
  ReviewSessionUsage,
  ServerState,
} from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import type {
  GaugeViewModel,
  HostCardViewModel,
  MetricCellViewModel,
  MonitoringHeaderViewModel,
  MonitoringSectionViewModel,
  ProcessCardViewModel,
  ServerCardViewModel,
  SessionRowViewModel,
  SessionsViewModel,
  SessionTableViewModel,
} from '@/frontend/modules/monitoring/interface-adapters/viewModels/monitoring.viewModel.js';
import { formatActiveEngineLabel } from '@/frontend/shared/aiProviderCatalog.js';
import { formatBytes } from '@/frontend/shared/format/byteSize.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';

const SESSION_COLUMNS = ['worktree', 'duration', 'processes', 'memory', 'cpu'];
const SECONDS_PER_DAY = 86_400;
const SECONDS_PER_HOUR = 3600;
const WARN_PERCENT = 65;
const DANGER_PERCENT = 85;

function clampPercent(used: number, total: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}

function gaugeTone(percent: number): string {
  if (percent >= DANGER_PERCENT) return 'danger';
  if (percent >= WARN_PERCENT) return 'warn';
  return 'ok';
}

function secondsBetween(startIso: string | null, endIso: string): number | null {
  if (!startIso) return null;
  const elapsed = Date.parse(endIso) - Date.parse(startIso);
  return Number.isNaN(elapsed) ? null : elapsed / 1000;
}

/** Legacy `buildMonitoringViewModel` + `renderMonitoringViewHtml` wording (SPEC-234). */
export class MonitoringPresenter implements Presenter<
  MonitoringScreen,
  MonitoringSectionViewModel
> {
  constructor(private readonly translator: Translator) {}

  presentHeader(): MonitoringHeaderViewModel {
    return {
      title: this.translate('monitoring.view.title'),
      subtitle: this.translate('monitoring.subtitle'),
      refreshLabel: this.translate('monitoring.refresh'),
    };
  }

  present(screen: MonitoringScreen): MonitoringSectionViewModel {
    const { snapshot, offline } = screen.reading;
    if (snapshot === null) {
      return {
        kind: 'status',
        message: this.translate(offline ? 'monitoring.offline' : 'monitoring.loading'),
      };
    }
    return {
      kind: 'snapshot',
      offlineMessage: offline ? this.translate('monitoring.offline') : null,
      server: this.presentServer(snapshot.server),
      process: this.presentProcess(snapshot.process),
      host: this.presentHost(snapshot.host),
      sessions: this.presentSessions(snapshot, screen),
    };
  }

  private presentServer(server: ServerState): ServerCardViewModel {
    const tone = server.status === 'degraded' ? 'error' : 'ok';
    const supervisor = this.translate(`monitoring.supervisor.${server.supervisor.state}`);
    const reason = server.supervisor.reason;
    return {
      title: this.translate('monitoring.server.title'),
      statusClassName: `mon-status tone-${tone} mono`,
      dotClassName: `dot dot-${tone}`,
      statusLabel: this.translate(`monitoring.server.status.${server.status}`),
      cells: [
        this.cell('monitoring.server.uptime', this.duration(server.uptimeSeconds)),
        this.cell('monitoring.server.version', server.version),
        {
          ...this.cell(
            'monitoring.server.supervisor',
            reason ? `${supervisor} · ${reason}` : supervisor,
          ),
          title: reason ? reason : null,
          className: 'mon-cell is-wide',
        },
      ],
    };
  }

  private presentProcess(process: ProcessUsage): ProcessCardViewModel {
    const { memory } = process;
    return {
      title: this.translate('monitoring.process.title'),
      pidLabel: `PID ${process.pid}`,
      heapGauge: this.gauge(
        this.translate('monitoring.process.heapUsed'),
        clampPercent(memory.heapUsedBytes, memory.heapTotalBytes),
        `${formatBytes(memory.heapUsedBytes)} / ${formatBytes(memory.heapTotalBytes)}`,
      ),
      residentMemoryLabel: this.translate('monitoring.process.rss'),
      residentMemory: formatBytes(memory.rssBytes),
      cpuLabel: this.translate('monitoring.cpu'),
      cpu: this.cpuPercent(process.cpuPercent),
    };
  }

  private presentHost(host: HostUsage): HostCardViewModel {
    const usedBytes = Math.max(0, host.totalMemoryBytes - host.freeMemoryBytes);
    const load = host.loadAverage;
    return {
      title: this.translate('monitoring.host.title'),
      ramGauge: this.gauge(
        'RAM',
        clampPercent(usedBytes, host.totalMemoryBytes),
        this.translate('monitoring.host.ramDetail', {
          free: formatBytes(host.freeMemoryBytes),
          total: formatBytes(host.totalMemoryBytes),
        }),
      ),
      loadAverage: this.cell(
        'monitoring.host.loadAverage',
        [load.oneMinute, load.fiveMinutes, load.fifteenMinutes]
          .map((value) => value.toFixed(2))
          .join(' · '),
      ),
    };
  }

  private presentSessions(
    snapshot: MonitoringSnapshot,
    screen: MonitoringScreen,
  ): SessionsViewModel {
    const { sessions } = snapshot;
    const rows = sessions.items.map((session) => this.sessionRow(session, snapshot.sampledAt));
    const engineLabel = formatActiveEngineLabel(screen.engine.provider, screen.engine.model);
    return {
      ariaLabel: this.translate('monitoring.sessions.title'),
      title: `${this.translate('monitoring.sessions.title')} (${[String(rows.length), engineLabel].join(' · ')})`,
      isLive: rows.length > 0,
      concurrencyLabel:
        screen.concurrencyLimit === null
          ? null
          : this.translate('monitoring.sessions.concurrencyLimit', {
              limit: screen.concurrencyLimit,
            }),
      notice: this.sessionNotice(sessions),
      table: this.sessionTable(rows),
    };
  }

  private sessionNotice(sessions: ReviewSessions): string | null {
    if (!sessions.available) return this.translate('monitoring.sessions.unavailable');
    if (!sessions.resourcesAvailable) {
      return this.translate('monitoring.sessions.resourcesUnavailable');
    }
    return null;
  }

  private sessionTable(rows: readonly SessionRowViewModel[]): SessionTableViewModel {
    if (rows.length === 0) {
      return { kind: 'empty', message: this.translate('monitoring.sessions.empty') };
    }
    return {
      kind: 'rows',
      headers: SESSION_COLUMNS.map((column) => this.translate(`monitoring.column.${column}`)),
      rows,
    };
  }

  private sessionRow(session: ReviewSessionUsage, sampledAt: string): SessionRowViewModel {
    const duration = this.duration(secondsBetween(session.startedAt, sampledAt));
    if (session.memoryBytes === null) {
      const unavailable = this.translate('monitoring.unavailable');
      return {
        worktree: session.worktree,
        duration,
        processes: unavailable,
        memory: unavailable,
        cpu: unavailable,
      };
    }
    return {
      worktree: session.worktree,
      duration,
      processes: String(session.processCount),
      memory: formatBytes(session.memoryBytes),
      cpu: this.cpuPercent(session.cpuPercent),
    };
  }

  private gauge(label: string, percent: number, detail: string): GaugeViewModel {
    return {
      label,
      detail,
      fillClassName: `mon-fill is-${gaugeTone(percent)}`,
      widthPercent: percent,
    };
  }

  private cell(labelKey: string, value: string): MetricCellViewModel {
    return { label: this.translate(labelKey), value, title: null, className: 'mon-cell' };
  }

  private duration(seconds: number | null): string {
    if (seconds === null || !Number.isFinite(seconds)) return '—';
    const total = Math.max(0, Math.floor(seconds));
    const days = Math.floor(total / SECONDS_PER_DAY);
    const hours = Math.floor((total % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
    const minutes = Math.floor((total % SECONDS_PER_HOUR) / 60);
    if (days > 0) return this.translate('monitoring.duration.days', { days, hours });
    if (hours > 0) {
      return this.translate('monitoring.duration.hours', {
        hours,
        minutes: String(minutes).padStart(2, '0'),
      });
    }
    if (minutes > 0) return this.translate('monitoring.duration.minutes', { minutes });
    return this.translate('monitoring.duration.seconds', { seconds: total });
  }

  private cpuPercent(percent: number | null): string {
    return percent === null ? this.translate('monitoring.measuring') : `${percent.toFixed(1)} %`;
  }

  private translate(key: string, parameters?: TranslationParameters): string {
    return this.translator.translate(key, parameters);
  }
}
