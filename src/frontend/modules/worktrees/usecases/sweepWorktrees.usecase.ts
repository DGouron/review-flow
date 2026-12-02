import type {
  SweepOutcome,
  WorktreePoolGateway,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class SweepWorktreesUseCase implements UseCase<void, Promise<SweepOutcome>> {
  constructor(private readonly worktreePoolGateway: WorktreePoolGateway) {}

  async execute(): Promise<SweepOutcome> {
    try {
      return await this.worktreePoolGateway.runSweep();
    } catch {
      return 'unreachable';
    }
  }
}
