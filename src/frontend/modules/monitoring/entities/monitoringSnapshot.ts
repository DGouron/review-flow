export type ServerHealthStatus = 'ok' | 'degraded';

export type SupervisorState = 'up' | 'down' | 'unknown';

export type ServerState = {
  readonly status: ServerHealthStatus;
  readonly uptimeSeconds: number;
  readonly version: string;
  readonly supervisor: { readonly state: SupervisorState; readonly reason: string | null };
};

export type ProcessUsage = {
  readonly pid: number;
  readonly memory: {
    readonly rssBytes: number;
    readonly heapUsedBytes: number;
    readonly heapTotalBytes: number;
  };
  /** `null` until the second sample. */
  readonly cpuPercent: number | null;
};

export type HostUsage = {
  readonly loadAverage: {
    readonly oneMinute: number;
    readonly fiveMinutes: number;
    readonly fifteenMinutes: number;
  };
  readonly totalMemoryBytes: number;
  readonly freeMemoryBytes: number;
};

export type ReviewSessionUsage = {
  readonly worktree: string;
  readonly startedAt: string | null;
  readonly processCount: number;
  /** `null` when the session processes could not be measured. */
  readonly memoryBytes: number | null;
  readonly cpuPercent: number | null;
};

export type ReviewSessions = {
  readonly available: boolean;
  readonly resourcesAvailable: boolean;
  readonly items: readonly ReviewSessionUsage[];
};

/** `GET /api/monitoring` (SPEC-234). */
export type MonitoringSnapshot = {
  readonly sampledAt: string;
  readonly server: ServerState;
  readonly process: ProcessUsage;
  readonly host: HostUsage;
  readonly sessions: ReviewSessions;
};

/** The last snapshot read and whether the last read failed (legacy `lastMonitoringSnapshot`, `monitoringOffline`). */
export type MonitoringReading = {
  readonly snapshot: MonitoringSnapshot | null;
  readonly offline: boolean;
};

export type EngineChoice = {
  readonly provider: string;
  readonly model: string;
};

/** Legacy `activeEngineLabel()` without a loaded project. */
export const DEFAULT_ENGINE_CHOICE: EngineChoice = { provider: 'anthropic', model: 'sonnet-4' };

/** What the monitoring view shows besides the snapshot: the session table title details. */
export type MonitoringScreen = {
  readonly reading: MonitoringReading;
  readonly engine: EngineChoice;
  /** Header capacity total; `null` when it is zero (legacy `totalCapacity || null`). */
  readonly concurrencyLimit: number | null;
};
