import type { WorktreePoolGateway } from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type { WorktreePool } from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Rejects when the pool cannot be read: the caller keeps what it shows. */
export class LoadWorktreePoolUseCase implements UseCase<void, Promise<WorktreePool>> {
  constructor(private readonly worktreePoolGateway: WorktreePoolGateway) {}

  async execute(): Promise<WorktreePool> {
    return this.worktreePoolGateway.fetchPool();
  }
}
