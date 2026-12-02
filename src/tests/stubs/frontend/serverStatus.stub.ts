import type { ServerStatusGateway } from '@/frontend/modules/serverStatus/entities/serverStatus.gateway.js';
import type { ServerStatus } from '@/frontend/modules/serverStatus/entities/serverStatus.js';
import type { ServerStatusEventsGateway } from '@/frontend/modules/serverStatus/entities/serverStatusEvents.gateway.js';
import { ServerStatusBuilder } from '@/tests/builders/frontend/serverStatus.builder.js';

export class StubServerStatusGateway implements ServerStatusGateway {
  fetchCount = 0;
  status: ServerStatus | Error = new ServerStatusBuilder().build();

  async fetchStatus(): Promise<ServerStatus> {
    this.fetchCount += 1;
    if (this.status instanceof Error) throw this.status;
    return this.status;
  }
}

export class StubServerStatusEventsGateway implements ServerStatusEventsGateway {
  private readonly listeners = new Set<() => void>();

  onStatusChanged(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emitStatusChanged(): void {
    for (const listener of this.listeners) listener();
  }

  listenerCount(): number {
    return this.listeners.size;
  }
}
