import type { LinkEvent } from '@/frontend/modules/systemHealth/entities/connectionState.js';
import type { ConnectionEventsGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type {
  RealtimeClient,
  RealtimeConnectionState,
} from '@/frontend/shared/foundation/realtimeClient.js';

const LINK_EVENT_BY_STATE: Readonly<Record<RealtimeConnectionState, LinkEvent>> = {
  connecting: 'socket-connecting',
  open: 'socket-open',
  closed: 'socket-closed',
};

export class ConnectionEventsRealtimeGateway implements ConnectionEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onLinkEvent(listener: (event: LinkEvent) => void): () => void {
    return this.realtimeClient.onConnectionChange((state) => listener(LINK_EVENT_BY_STATE[state]));
  }
}
