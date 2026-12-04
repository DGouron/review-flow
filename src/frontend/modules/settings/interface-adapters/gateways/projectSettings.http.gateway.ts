import { z } from 'zod';

import type {
  ProjectConfigRead,
  ProjectConfigSave,
  ProjectSettingsGateway,
} from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const configSchema = z.record(z.string(), z.unknown());

const readAnswerSchema = z.object({
  success: z.unknown().optional(),
  config: configSchema.nullish(),
  error: z.unknown().optional(),
});

const errorAnswerSchema = z.object({ error: z.string() });
const savedAnswerSchema = z.object({ config: configSchema });

function projectConfigPath(projectPath: string): string {
  return `/api/project-config?path=${encodeURIComponent(projectPath)}`;
}

function errorOf(body: unknown): string | null {
  const answer = errorAnswerSchema.safeParse(body);
  return answer.success && answer.data.error !== '' ? answer.data.error : null;
}

/** `/api/project-config`: `{ success, config }` or `{ success: false, error }`; PATCH answers `{ config }`. */
export class ProjectSettingsHttpGateway implements ProjectSettingsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchProjectConfig(projectPath: string): Promise<ProjectConfigRead> {
    const response = await this.httpClient.get(projectConfigPath(projectPath));
    const answer = readAnswerSchema.parse(response.body);
    if (!answer.success) return { kind: 'refused', error: errorOf(answer) };
    if (!answer.config) throw new Error('Project config answer without config');
    return { kind: 'loaded', rawConfig: answer.config };
  }

  async saveProjectConfig(
    projectPath: string,
    patch: Readonly<Record<string, unknown>>,
  ): Promise<ProjectConfigSave> {
    const response = await this.httpClient.send('PATCH', projectConfigPath(projectPath), patch);
    if (!response.ok) return { kind: 'refused', error: errorOf(response.body) };
    const saved = savedAnswerSchema.safeParse(response.body);
    return { kind: 'saved', rawConfig: saved.success ? saved.data.config : null };
  }
}
