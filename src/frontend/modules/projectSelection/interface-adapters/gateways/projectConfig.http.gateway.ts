import { z } from 'zod';

import type {
  ProjectConfigAnswer,
  ProjectConfigGateway,
} from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { ProjectConfig } from '@/frontend/shared/shell/projectSelection.js';

const projectConfigAnswerSchema = z.object({
  success: z.unknown().optional(),
  config: z.record(z.string(), z.unknown()).nullish(),
  error: z.unknown().optional(),
});

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** Reads the shell fields of a project config as the server sends it (GET answer or PATCH answer). */
export function toProjectConfig(rawConfig: Readonly<Record<string, unknown>>): ProjectConfig {
  return {
    platform: rawConfig.gitlab ? 'gitlab' : rawConfig.github ? 'github' : null,
    provider: textOrNull(rawConfig.provider),
    model: textOrNull(rawConfig.model),
    defaultModel: textOrNull(rawConfig.defaultModel),
    reviewSkill: textOrNull(rawConfig.reviewSkill),
    reviewFollowupSkill: textOrNull(rawConfig.reviewFollowupSkill),
    reviewSlaHours: typeof rawConfig.reviewSlaHours === 'number' ? rawConfig.reviewSlaHours : null,
    qualityThreshold: textOrNull(rawConfig.qualityThreshold),
    rawConfig,
  };
}

/** The server answers `{ success, config }` or `{ success: false, error }`, with 400 for a bad path. */
export class ProjectConfigHttpGateway implements ProjectConfigGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchProjectConfig(projectPath: string): Promise<ProjectConfigAnswer> {
    const response = await this.httpClient.get(
      `/api/project-config?path=${encodeURIComponent(projectPath)}`,
    );
    const answer = projectConfigAnswerSchema.parse(response.body);
    if (answer.success && answer.config) {
      return { kind: 'loaded', config: toProjectConfig(answer.config) };
    }
    return { kind: 'refused', error: String(answer.error ?? '') };
  }
}
