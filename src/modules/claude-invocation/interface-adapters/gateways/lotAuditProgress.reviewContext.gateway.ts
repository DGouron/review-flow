import type { LotAuditProgressGateway } from '@/modules/claude-invocation/entities/roleSession/lotAuditProgress.gateway.js';
import type { RoleSessionJob } from '@/modules/claude-invocation/entities/roleSession/roleSessionJob.gateway.js';
import type { ReviewContextGateway } from '@/modules/review-execution/entities/reviewContext/reviewContext.gateway.js';

export class LotAuditProgressReviewContextGateway implements LotAuditProgressGateway {
  constructor(private readonly reviewContextGateway: ReviewContextGateway) {}

  completeAudits(job: RoleSessionJob, audits: string[]): void {
    if (job.mergeRequestId === null) return;
    const context = this.reviewContextGateway.read(job.localPath, job.mergeRequestId);
    if (context === null) return;
    const alreadyCompleted = context.progress.stepsCompleted ?? [];
    this.reviewContextGateway.updateProgress(job.localPath, job.mergeRequestId, {
      ...context.progress,
      stepsCompleted: [...new Set([...alreadyCompleted, ...audits])],
    });
  }
}
