import type { StatsProject } from '@/frontend/modules/stats/entities/statsProject.js';
import type { StatsReport } from '@/frontend/modules/stats/entities/statsReport.js';

export interface StatsGateway {
  /** Rejects when the server cannot be reached or answers an unexpected payload. */
  fetchProjects(): Promise<readonly StatsProject[]>;
  /** `null` when the server has no summary for the project; rejects on network or payload failure. */
  fetchReport(projectPath: string): Promise<StatsReport | null>;
  /** Rejects unless the server accepted to recalculate (and backfill) the project stats. */
  requestRecalculation(projectPath: string): Promise<void>;
}
