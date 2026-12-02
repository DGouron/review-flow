import type { BackfillEventsGateway } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';

export class BackfillEventsRealtimeGateway implements BackfillEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onBackfillComplete(listener: () => void): () => void {
    return this.realtimeClient.subscribe('backfill-complete', () => listener());
  }
}
