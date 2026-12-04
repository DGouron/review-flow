import type { RepositoriesGateway } from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';
import { parseRepositoriesPayload } from '@/frontend/shared/shell/repositoriesPayload.js';

export class RepositoriesHttpGateway implements RepositoriesGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchRepositories(): Promise<readonly Repository[]> {
    const response = await this.httpClient.get('/api/repositories');
    return parseRepositoriesPayload(response.body);
  }
}
