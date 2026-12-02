import type { TribunalLiveEventsGateway } from '@/frontend/modules/tribunal/entities/tribunal.gateway.js';
import type { RealtimeClient, Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';

export class TribunalLiveEventsRealtimeGateway implements TribunalLiveEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onStateChanged(listener: () => void): Unsubscribe {
    return this.realtimeClient.subscribe('state', () => listener());
  }
}
