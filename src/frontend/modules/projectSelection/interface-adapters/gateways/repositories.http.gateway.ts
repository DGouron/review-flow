import { z } from 'zod';

import type { RepositoriesGateway } from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

const repositorySchema = z.object({
  name: z.string(),
  localPath: z.string(),
  enabled: z.boolean().optional(),
  slaSummary: z.object({ activeCount: z.number(), breachCount: z.number() }).nullish(),
});

const repositoriesAnswerSchema = z.object({ repositories: z.array(repositorySchema) });

function parseRepositories(body: unknown): readonly Repository[] {
  const parsed = repositoriesAnswerSchema.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.repositories.map((repository) => ({
    name: repository.name,
    localPath: repository.localPath,
    enabled: repository.enabled !== false,
    slaSummary: repository.slaSummary
      ? {
          activeCount: repository.slaSummary.activeCount,
          breachCount: repository.slaSummary.breachCount,
        }
      : null,
  }));
}

export class RepositoriesHttpGateway implements RepositoriesGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchRepositories(): Promise<readonly Repository[]> {
    const response = await this.httpClient.get('/api/repositories');
    return parseRepositories(response.body);
  }
}
