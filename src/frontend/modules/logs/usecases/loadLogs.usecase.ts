import type { LogEntry } from '@/frontend/modules/logs/entities/logEntry.js';
import type { LogsGateway } from '@/frontend/modules/logs/entities/logs.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` when the server cannot be reached: the sheet opens with the logs already known. */
export class LoadLogsUseCase implements UseCase<void, Promise<readonly LogEntry[] | null>> {
  constructor(private readonly logsGateway: LogsGateway) {}

  async execute(): Promise<readonly LogEntry[] | null> {
    try {
      return await this.logsGateway.fetchLogs();
    } catch {
      return null;
    }
  }
}
