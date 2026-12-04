import type { ServerStatusGateway } from '@/frontend/modules/serverStatus/entities/serverStatus.gateway.js';
import type { ServerStatusReading } from '@/frontend/modules/serverStatus/entities/serverStatus.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type LoadedServerStatusReading = Exclude<ServerStatusReading, { kind: 'loading' }>;

export class LoadServerStatusUseCase implements UseCase<void, Promise<LoadedServerStatusReading>> {
  constructor(private readonly serverStatusGateway: ServerStatusGateway) {}

  async execute(): Promise<LoadedServerStatusReading> {
    try {
      const status = await this.serverStatusGateway.fetchStatus();
      return { kind: 'available', status };
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
