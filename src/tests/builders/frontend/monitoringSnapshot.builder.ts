import type {
  MonitoringSnapshot,
  ReviewSessionUsage,
} from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

const GIGABYTE = 1024 ** 3;

const MEASURED_SESSION: ReviewSessionUsage = {
  worktree: 'github-acme-app-1526',
  startedAt: '2026-12-02T09:55:00.000Z',
  processCount: 3,
  memoryBytes: 300 * 1024 ** 2,
  cpuPercent: 40,
};

/** The snapshot of `GET /api/monitoring`; the built object is also the JSON body the server answers. */
export class MonitoringSnapshotBuilder extends EntityBuilder<
  Mutable<MonitoringSnapshot>,
  MonitoringSnapshot
> {
  constructor() {
    super({
      sampledAt: '2026-12-02T10:00:00.000Z',
      server: {
        status: 'ok',
        uptimeSeconds: 93_780,
        version: '4.1.0',
        supervisor: { state: 'up', reason: null },
      },
      process: {
        pid: 4242,
        memory: {
          rssBytes: 200 * 1024 ** 2,
          heapUsedBytes: 70 * 1024 ** 2,
          heapTotalBytes: 100 * 1024 ** 2,
        },
        cpuPercent: 12.5,
      },
      host: {
        loadAverage: { oneMinute: 0.5, fiveMinutes: 0.75, fifteenMinutes: 1 },
        totalMemoryBytes: 8 * GIGABYTE,
        freeMemoryBytes: 2 * GIGABYTE,
      },
      sessions: { available: true, resourcesAvailable: true, items: [] },
    });
  }

  withSession(): this {
    return this.addSession(MEASURED_SESSION);
  }

  withUnmeasuredSession(): this {
    return this.addSession({ ...MEASURED_SESSION, memoryBytes: null, cpuPercent: null });
  }

  withoutProcessMeasures(): this {
    this.props.sessions = { ...this.props.sessions, resourcesAvailable: false };
    return this;
  }

  withUnavailableSessions(): this {
    this.props.sessions = { ...this.props.sessions, available: false };
    return this;
  }

  degraded(reason: string): this {
    this.props.server = {
      ...this.props.server,
      status: 'degraded',
      supervisor: { state: 'down', reason },
    };
    return this;
  }

  withFirstCpuSample(): this {
    this.props.process = { ...this.props.process, cpuPercent: null };
    return this;
  }

  private addSession(session: ReviewSessionUsage): this {
    this.props.sessions = {
      ...this.props.sessions,
      items: [...this.props.sessions.items, { ...session }],
    };
    return this;
  }

  build(): MonitoringSnapshot {
    return structuredClone(this.props);
  }
}
