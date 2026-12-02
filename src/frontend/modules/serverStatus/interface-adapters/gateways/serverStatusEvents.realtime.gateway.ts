import type { ServerStatusEventsGateway } from '@/frontend/modules/serverStatus/entities/serverStatusEvents.gateway.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';

export class ServerStatusEventsRealtimeGateway implements ServerStatusEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onStatusChanged(listener: () => void): () => void {
    return this.realtimeClient.subscribe('state', () => listener());
  }
}
