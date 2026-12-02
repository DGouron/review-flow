import type { ProjectStatsGateway } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

export class ProjectStatsHttpGateway implements ProjectStatsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async reloadProjectStats(projectPath: string): Promise<void> {
    await this.httpClient.get(`/api/stats?path=${encodeURIComponent(projectPath)}`);
  }
}
