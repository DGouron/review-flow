import type { Overview } from '@/frontend/modules/overview/entities/overview.js';

export interface OverviewGateway {
  /** Rejects when the server cannot be reached or answers no JSON. */
  fetchOverview(): Promise<Overview>;
}

export interface OverviewEventsGateway {
  /** Every realtime `init` / `state` snapshot of the server. */
  onServerState(listener: () => void): () => void;
}
