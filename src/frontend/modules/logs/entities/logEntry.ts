export const MAX_KEPT_LOGS = 200;

/** A server log line (`/api/logs`, realtime `log`); fields are kept as loose as the server sends them. */
export type LogEntry = {
  readonly timestamp: string | number | null;
  readonly level: string | null;
  readonly message: string;
  readonly data: unknown;
};

/** Legacy `handleLogMessage`: the newest line goes last, the oldest drops beyond 200. */
export function appendLog(logs: readonly LogEntry[], entry: LogEntry): readonly LogEntry[] {
  const appended = [...logs, entry];
  return appended.length > MAX_KEPT_LOGS ? appended.slice(1) : appended;
}

export function countAlerts(logs: readonly LogEntry[]): number {
  return logs.filter((log) => log.level === 'error' || log.level === 'warn').length;
}
