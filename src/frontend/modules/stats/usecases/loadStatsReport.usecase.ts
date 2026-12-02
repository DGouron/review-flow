import type { StatsGateway } from '@/frontend/modules/stats/entities/stats.gateway.js';
import type { StatsReportReading } from '@/frontend/modules/stats/entities/statsReport.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class LoadStatsReportUseCase implements UseCase<string | null, Promise<StatsReportReading>> {
  constructor(private readonly statsGateway: StatsGateway) {}

  async execute(projectPath: string | null): Promise<StatsReportReading> {
    if (projectPath === null) return { kind: 'noProject' };
    try {
      const report = await this.statsGateway.fetchReport(projectPath);
      return report === null ? { kind: 'noData' } : { kind: 'loaded', report };
    } catch {
      return { kind: 'failed' };
    }
  }
}
