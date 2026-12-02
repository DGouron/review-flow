import { z } from 'zod';

import type { MonitoringSnapshotGateway } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.gateway.js';
import type { MonitoringSnapshot } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const monitoringSnapshotSchema = z.object({
  sampledAt: z.string(),
  server: z.object({
    status: z.enum(['ok', 'degraded']),
    uptimeSeconds: z.number(),
    version: z.string(),
    supervisor: z.object({
      state: z.enum(['up', 'down', 'unknown']),
      reason: z.string().nullable(),
    }),
  }),
  process: z.object({
    pid: z.number(),
    memory: z.object({
      rssBytes: z.number(),
      heapUsedBytes: z.number(),
      heapTotalBytes: z.number(),
    }),
    cpuPercent: z.number().nullable(),
  }),
  host: z.object({
    loadAverage: z.object({
      oneMinute: z.number(),
      fiveMinutes: z.number(),
      fifteenMinutes: z.number(),
    }),
    totalMemoryBytes: z.number(),
    freeMemoryBytes: z.number(),
  }),
  sessions: z.object({
    available: z.boolean(),
    resourcesAvailable: z.boolean(),
    items: z.array(
      z.object({
        worktree: z.string(),
        startedAt: z.string().nullable(),
        processCount: z.number(),
        memoryBytes: z.number().nullable(),
        cpuPercent: z.number().nullable(),
      }),
    ),
  }),
});

/** `GET /api/monitoring` (legacy `fetchMonitoringSnapshot`; the server answers `cache-control: no-store`). */
export class MonitoringSnapshotHttpGateway implements MonitoringSnapshotGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchSnapshot(): Promise<MonitoringSnapshot> {
    const response = await this.httpClient.get('/api/monitoring');
    if (!response.ok) throw new Error(`Monitoring request failed: ${response.status}`);
    return monitoringSnapshotSchema.parse(response.body);
  }
}
