import type {
  TribunalHearing,
  TribunalOverview,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';

export interface TribunalGateway {
  fetchOverview(projectPath: string): Promise<TribunalOverview>;
  fetchHearing(jobId: string): Promise<TribunalHearing>;
}

/** The realtime `state` message: the server's review state changed. */
export interface TribunalLiveEventsGateway {
  onStateChanged(listener: () => void): Unsubscribe;
}
