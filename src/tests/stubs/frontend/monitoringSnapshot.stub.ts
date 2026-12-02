import type { MonitoringSnapshotGateway } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.gateway.js';
import type { MonitoringSnapshot } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import { MonitoringSnapshotBuilder } from '@/tests/builders/frontend/monitoringSnapshot.builder.js';

export class StubMonitoringSnapshotGateway implements MonitoringSnapshotGateway {
  snapshot: MonitoringSnapshot | Error = new MonitoringSnapshotBuilder().build();

  async fetchSnapshot(): Promise<MonitoringSnapshot> {
    if (this.snapshot instanceof Error) throw this.snapshot;
    return this.snapshot;
  }
}
