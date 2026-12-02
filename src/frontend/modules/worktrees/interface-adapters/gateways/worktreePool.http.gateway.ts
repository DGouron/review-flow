import { z } from 'zod';

import type {
  CleanupOutcome,
  SweepOutcome,
  WorktreePoolGateway,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type {
  WorktreeCleanupTarget,
  WorktreePool,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const platformSchema = z.enum(['gitlab', 'github']);

const worktreePoolSchema = z.object({
  totalCount: z.number(),
  totalSizeBytes: z.number(),
  activeCount: z.number(),
  idleCount: z.number(),
  staleCount: z.number(),
  nextSweepAt: z.string(),
  lastSweep: z.object({ ranAt: z.string(), removed: z.number(), failures: z.number() }).nullable(),
  groups: z.array(
    z.object({
      platform: platformSchema,
      projectPath: z.string(),
      worktrees: z.array(
        z.object({
          mrNumber: z.number(),
          path: z.string(),
          ageSeconds: z.number(),
          sizeBytes: z.number().nullable(),
          status: z.enum(['active', 'idle', 'stale']),
        }),
      ),
    }),
  ),
  degradedCount: z.number().nullish(),
  degraded: z
    .array(
      z.object({
        platform: platformSchema,
        projectPath: z.string(),
        mrNumber: z.number(),
        reasonLabel: z.string(),
        recommendedAction: z.string(),
      }),
    )
    .nullish(),
});

const CONFLICT = 409;

/** `GET /api/worktrees`, `POST /api/worktrees/sweep`, `POST /api/worktrees/cleanup` (legacy `worktreePanel.js`). */
export class WorktreePoolHttpGateway implements WorktreePoolGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchPool(): Promise<WorktreePool> {
    const response = await this.httpClient.get('/api/worktrees');
    if (!response.ok) throw new Error(`Worktree overview request failed: ${response.status}`);
    const pool = worktreePoolSchema.parse(response.body);
    return {
      ...pool,
      degradedCount: pool.degradedCount ?? 0,
      degraded: pool.degraded ?? [],
    };
  }

  async runSweep(): Promise<SweepOutcome> {
    const response = await this.httpClient.send('POST', '/api/worktrees/sweep', null);
    if (response.ok) return 'swept';
    return response.status === CONFLICT ? 'already-running' : 'failed';
  }

  async forceCleanup(target: WorktreeCleanupTarget): Promise<CleanupOutcome> {
    const response = await this.httpClient.send('POST', '/api/worktrees/cleanup', {
      platform: target.platform,
      projectPath: target.projectPath,
      mrNumber: target.mrNumber,
    });
    return response.ok ? 'cleaned' : 'refused';
  }
}
