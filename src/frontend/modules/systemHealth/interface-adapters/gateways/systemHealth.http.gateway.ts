import { z } from 'zod';

import type {
  AiEngineStatus,
  AiEngineStatusGateway,
  PlatformCliGateway,
  PlatformCliStatus,
} from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';

const jsonObjectSchema = z.record(z.string(), z.unknown());

function textOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

/** The engine health as served (any HTTP status), like the legacy `response.json()`. */
export class AiEngineStatusHttpGateway implements AiEngineStatusGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchStatus(projectPath: string | null): Promise<AiEngineStatus> {
    const query = projectPath ? `?${new URLSearchParams({ projectPath }).toString()}` : '';
    const response = await this.httpClient.get(`/api/ai-engine/status${query}`);
    const body = jsonObjectSchema.parse(response.body);
    return {
      available: Boolean(body.available),
      statusLabel: textOrNull(body.statusLabel),
      version: textOrNull(body.version),
      message: textOrNull(body.message),
      remediation: textOrNull(body.remediation),
    };
  }
}

export class PlatformCliHttpGateway implements PlatformCliGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchStatus(platform: ProjectPlatform): Promise<PlatformCliStatus> {
    const response = await this.httpClient.get(
      platform === 'gitlab' ? '/api/gitlab/status' : '/api/github/status',
    );
    const body = jsonObjectSchema.parse(response.body);
    return {
      available: Boolean(body.available),
      authenticated: Boolean(body.authenticated),
      username: textOrNull(body.username),
      message: textOrNull(body.message),
    };
  }
}
