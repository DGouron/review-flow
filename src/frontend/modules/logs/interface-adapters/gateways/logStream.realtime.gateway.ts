import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';
import type { LogStreamGateway } from '@/frontend/modules/logs/entities/logs.gateway.js';
import { toLogEntry } from '@/frontend/modules/logs/interface-adapters/gateways/logs.http.gateway.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';

export class LogStreamRealtimeGateway implements LogStreamGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onLog(listener: (entry: LogEntry) => void): () => void {
    return this.realtimeClient.subscribe('log', (message) => listener(toLogEntry(message.log)));
  }
}
