import { z } from 'zod';

import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

const repositorySchema = z.object({
  name: z.string(),
  localPath: z.string(),
  enabled: z.boolean().optional(),
  slaSummary: z.object({ activeCount: z.number(), breachCount: z.number() }).nullish(),
});

const repositoriesAnswerSchema = z.object({ repositories: z.array(repositorySchema) });

/**
 * The `repositories` of a `/api/repositories` answer (GET, POST, DELETE, PATCH) as shell
 * repositories; an answer without a valid list reads as none, like legacy `Array.isArray`.
 */
export function parseRepositoriesPayload(body: unknown): readonly Repository[] {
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
