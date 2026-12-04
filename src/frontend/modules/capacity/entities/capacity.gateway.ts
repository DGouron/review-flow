import type {
  ActiveJob,
  CapacityLoad,
} from '@/frontend/modules/capacity/entities/headerCapacity.js';

export interface CapacityGateway {
  /** `null` when the overview carries no header capacity; rejects when the server cannot be reached. */
  fetchCapacityLoad(): Promise<CapacityLoad | null>;
}

export interface ActiveJobsGateway {
  current(): readonly ActiveJob[];
  onChange(listener: () => void): () => void;
}

export interface OverviewRefreshGateway {
  /** Realtime `init` and `state` messages, after which the legacy refreshed the overview. */
  onServerState(listener: () => void): () => void;
}
