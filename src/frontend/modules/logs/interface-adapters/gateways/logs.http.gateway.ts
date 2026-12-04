import { z } from 'zod';

import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';
import type { LogsGateway } from '@/frontend/modules/logs/entities/logs.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const logsAnswerSchema = z.object({ logs: z.unknown().optional() });

/** One log line as the server sends it; shared with the realtime `log` messages. */
export function toLogEntry(value: unknown): LogEntry {
  const log = typeof value === 'object' && value !== null ? value : {};
  const timestamp = 'timestamp' in log ? log.timestamp : null;
  const level = 'level' in log ? log.level : null;
  const message = 'message' in log ? log.message : null;
  return {
    timestamp: typeof timestamp === 'string' || typeof timestamp === 'number' ? timestamp : null,
    level: typeof level === 'string' ? level : null,
    message: message === null || message === undefined ? '' : String(message),
    data: 'data' in log ? log.data : null,
  };
}

export class LogsHttpGateway implements LogsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchLogs(): Promise<readonly LogEntry[]> {
    const response = await this.httpClient.get('/api/logs');
    const answer = logsAnswerSchema.parse(response.body);
    return Array.isArray(answer.logs) ? answer.logs.map(toLogEntry) : [];
  }
}
