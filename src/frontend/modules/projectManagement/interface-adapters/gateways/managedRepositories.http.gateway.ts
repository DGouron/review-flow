import { z } from 'zod';

import type {
  ManagedRepositoriesGateway,
  RepositoryChange,
} from '@/frontend/modules/projectManagement/entities/managedRepositories.gateway.js';
import type { HttpResponse } from '@/frontend/shared/foundation/httpClient.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import { parseRepositoriesPayload } from '@/frontend/shared/shell/repositoriesPayload.js';

const refusalSchema = z.object({ error: z.string() });

function toChange(response: HttpResponse): RepositoryChange {
  if (response.ok) {
    return { kind: 'changed', repositories: parseRepositoriesPayload(response.body) };
  }
  const refusal = refusalSchema.safeParse(response.body);
  return { kind: 'refused', error: refusal.success ? refusal.data.error : null };
}

function repositoryPath(localPath: string): string {
  return `/api/repositories?localPath=${encodeURIComponent(localPath)}`;
}

export class ManagedRepositoriesHttpGateway implements ManagedRepositoriesGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async add(localPath: string): Promise<RepositoryChange> {
    return toChange(await this.httpClient.send('POST', '/api/repositories', { localPath }));
  }

  async remove(localPath: string): Promise<RepositoryChange> {
    return toChange(await this.httpClient.send('DELETE', repositoryPath(localPath), null));
  }

  async setEnabled(localPath: string, enabled: boolean): Promise<RepositoryChange> {
    return toChange(await this.httpClient.send('PATCH', repositoryPath(localPath), { enabled }));
  }
}
