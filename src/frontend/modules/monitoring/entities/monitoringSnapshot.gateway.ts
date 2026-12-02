import type { MonitoringSnapshot } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';

export interface MonitoringSnapshotGateway {
  /** Rejects when the server cannot be reached, answers an error or an unreadable snapshot. */
  fetchSnapshot(): Promise<MonitoringSnapshot>;
}
