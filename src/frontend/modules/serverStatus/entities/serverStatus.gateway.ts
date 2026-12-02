import type { ServerStatus } from '@/frontend/modules/serverStatus/entities/serverStatus.js';

export interface ServerStatusGateway {
  /** Rejects when the server cannot be reached or answers an unexpected payload. */
  fetchStatus(): Promise<ServerStatus>;
}
