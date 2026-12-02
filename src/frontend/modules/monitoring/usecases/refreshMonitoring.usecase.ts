import type { MonitoringSnapshotGateway } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.gateway.js';
import type { MonitoringReading } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Legacy `refreshMonitoringSection`: a failed read keeps the last snapshot and turns offline. */
export class RefreshMonitoringUseCase implements UseCase<void, Promise<MonitoringReading>> {
  private reading: MonitoringReading = { snapshot: null, offline: false };

  constructor(private readonly monitoringSnapshotGateway: MonitoringSnapshotGateway) {}

  current(): MonitoringReading {
    return this.reading;
  }

  async execute(): Promise<MonitoringReading> {
    try {
      const snapshot = await this.monitoringSnapshotGateway.fetchSnapshot();
      this.reading = { snapshot, offline: false };
    } catch {
      this.reading = { snapshot: this.reading.snapshot, offline: true };
    }
    return this.reading;
  }
}
