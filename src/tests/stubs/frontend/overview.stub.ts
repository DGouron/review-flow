import type {
  OverviewEventsGateway,
  OverviewGateway,
} from '@/frontend/modules/overview/entities/overview.gateway.js';
import type { Overview } from '@/frontend/modules/overview/entities/overview.js';

export class StubOverviewGateway implements OverviewGateway {
  requestCount = 0;

  constructor(public answer: Overview | Error) {}

  async fetchOverview(): Promise<Overview> {
    this.requestCount += 1;
    if (this.answer instanceof Error) throw this.answer;
    return this.answer;
  }
}

export class ManualOverviewEvents implements OverviewEventsGateway {
  private readonly listeners = new Set<() => void>();

  onServerState(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emitServerState(): void {
    for (const listener of this.listeners) listener();
  }
}
