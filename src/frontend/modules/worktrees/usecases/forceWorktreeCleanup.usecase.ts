import type {
  CleanupOutcome,
  WorktreePoolGateway,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type { WorktreeCleanupTarget } from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class ForceWorktreeCleanupUseCase implements UseCase<
  WorktreeCleanupTarget,
  Promise<CleanupOutcome>
> {
  constructor(private readonly worktreePoolGateway: WorktreePoolGateway) {}

  async execute(target: WorktreeCleanupTarget): Promise<CleanupOutcome> {
    try {
      return await this.worktreePoolGateway.forceCleanup(target);
    } catch {
      return 'unreachable';
    }
  }
}
