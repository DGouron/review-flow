import { z } from 'zod';

import type { ServerStatusGateway } from '@/frontend/modules/serverStatus/entities/serverStatus.gateway.js';
import type { ServerStatus } from '@/frontend/modules/serverStatus/entities/serverStatus.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const apiStatusSchema = z.object({
  version: z.string(),
  latestVersion: z.string().nullable(),
  updateAvailable: z.boolean(),
});

export class ServerStatusHttpGateway implements ServerStatusGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchStatus(): Promise<ServerStatus> {
    const response = await this.httpClient.get('/api/status');
    if (!response.ok) {
      throw new Error(`Server status request failed with status ${response.status}`);
    }
    return apiStatusSchema.parse(response.body);
  }
}
