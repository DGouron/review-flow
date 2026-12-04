import type { WorktreeCleanupTarget } from '@/frontend/modules/worktrees/entities/worktreePool.js';
import { ForceWorktreeCleanupUseCase } from '@/frontend/modules/worktrees/usecases/forceWorktreeCleanup.usecase.js';
import { LoadWorktreePoolUseCase } from '@/frontend/modules/worktrees/usecases/loadWorktreePool.usecase.js';
import { PurgeExpiredReportsUseCase } from '@/frontend/modules/worktrees/usecases/purgeExpiredReports.usecase.js';
import { SweepWorktreesUseCase } from '@/frontend/modules/worktrees/usecases/sweepWorktrees.usecase.js';
import {
  StubReportRetentionGateway,
  StubWorktreePoolGateway,
} from '@/tests/stubs/frontend/worktreePool.stub.js';

const TARGET: WorktreeCleanupTarget = { platform: 'gitlab', projectPath: 'acme/api', mrNumber: 42 };

describe('worktree actions', () => {
  it('lets a failed pool read reject, so the view keeps what it shows', async () => {
    const gateway = new StubWorktreePoolGateway();
    gateway.pool = new Error('Worktree overview request failed: 503');

    await expect(new LoadWorktreePoolUseCase(gateway).execute()).rejects.toThrow('503');
  });

  it('answers the sweep outcome, unreachable when the request fails', async () => {
    const gateway = new StubWorktreePoolGateway();
    gateway.sweepOutcome = 'already-running';
    const conflict = await new SweepWorktreesUseCase(gateway).execute();
    gateway.sweepOutcome = new TypeError('Failed to fetch');

    expect(conflict).toBe('already-running');
    expect(await new SweepWorktreesUseCase(gateway).execute()).toBe('unreachable');
  });

  it('cleans the targeted worktree, unreachable when the request fails', async () => {
    const gateway = new StubWorktreePoolGateway();
    const cleaned = await new ForceWorktreeCleanupUseCase(gateway).execute(TARGET);
    gateway.cleanupOutcome = new TypeError('Failed to fetch');

    expect(cleaned).toBe('cleaned');
    expect(gateway.cleanedTargets).toEqual([TARGET]);
    expect(await new ForceWorktreeCleanupUseCase(gateway).execute(TARGET)).toBe('unreachable');
  });

  it('turns an unreachable purge into a failed one', async () => {
    const gateway = new StubReportRetentionGateway();
    const purged = await new PurgeExpiredReportsUseCase(gateway).execute();
    gateway.outcome = new TypeError('Failed to fetch');

    expect(purged).toEqual({ kind: 'purged', deletedCount: 3 });
    expect(await new PurgeExpiredReportsUseCase(gateway).execute()).toEqual({ kind: 'failed' });
  });
});
