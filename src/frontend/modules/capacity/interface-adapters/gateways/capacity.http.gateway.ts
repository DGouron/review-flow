import { z } from 'zod';

import type { CapacityGateway } from '@/frontend/modules/capacity/entities/capacity.gateway.js';
import type { CapacityLoad } from '@/frontend/modules/capacity/entities/headerCapacity.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const overviewSchema = z.object({
  headerCapacity: z.record(z.string(), z.unknown()).nullish(),
});

function finiteOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export class CapacityHttpGateway implements CapacityGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchCapacityLoad(): Promise<CapacityLoad | null> {
    const response = await this.httpClient.get('/api/overview');
    const overview = overviewSchema.parse(response.body);
    if (!overview.headerCapacity) return null;
    return {
      running: finiteOrZero(overview.headerCapacity.runningCount),
      total: finiteOrZero(overview.headerCapacity.totalCapacity),
    };
  }
}
