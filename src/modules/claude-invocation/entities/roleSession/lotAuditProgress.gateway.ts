import type { RoleSessionJob } from '@/modules/claude-invocation/entities/roleSession/roleSessionJob.gateway.js';

/** The review's dashboard progress, as far as the audits of its lots go. */
export interface LotAuditProgressGateway {
  /** Completing an audit already complete changes nothing. */
  completeAudits(job: RoleSessionJob, audits: string[]): void;
}
