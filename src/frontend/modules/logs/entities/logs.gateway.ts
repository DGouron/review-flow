import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';

export interface LogsGateway {
  /** Rejects when the server cannot be reached or answers no JSON object. */
  fetchLogs(): Promise<readonly LogEntry[]>;
}

export interface LogStreamGateway {
  onLog(listener: (entry: LogEntry) => void): () => void;
}
