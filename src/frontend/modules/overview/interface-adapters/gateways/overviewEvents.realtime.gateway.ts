import type { OverviewEventsGateway } from '@/frontend/modules/overview/entities/overview.gateway.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';

export class OverviewEventsRealtimeGateway implements OverviewEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onServerState(listener: () => void): () => void {
    const stops = [
      this.realtimeClient.subscribe('init', () => listener()),
      this.realtimeClient.subscribe('state', () => listener()),
    ];
    return () => stops.forEach((stop) => stop());
  }
}
