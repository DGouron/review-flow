import type { LotAuditProgressGateway } from '@/modules/claude-invocation/entities/roleSession/lotAuditProgress.gateway.js';
import type { RoleSessionJob } from '@/modules/claude-invocation/entities/roleSession/roleSessionJob.gateway.js';

export class InMemoryLotAuditProgressGateway implements LotAuditProgressGateway {
  completions: Array<{ jobId: string; audits: string[] }> = [];

  completeAudits(job: RoleSessionJob, audits: string[]): void {
    this.completions.push({ jobId: job.jobId, audits });
  }

  completedAuditsOf(jobId: string): string[] {
    return this.completions
      .filter((completion) => completion.jobId === jobId)
      .flatMap((completion) => completion.audits);
  }
}
