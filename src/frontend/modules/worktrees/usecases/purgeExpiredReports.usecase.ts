import type {
  PurgeOutcome,
  ReportRetentionGateway,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** An unreachable server is a failed purge (legacy catch → error toast). */
export class PurgeExpiredReportsUseCase implements UseCase<void, Promise<PurgeOutcome>> {
  constructor(private readonly reportRetentionGateway: ReportRetentionGateway) {}

  async execute(): Promise<PurgeOutcome> {
    try {
      return await this.reportRetentionGateway.purgeExpiredReports();
    } catch {
      return { kind: 'failed' };
    }
  }
}
