import type { RoleSessionRecord } from '@/modules/claude-invocation/entities/roleSession/roleSession.schema.js';
import type { RoleSessionSubject } from '@/modules/claude-invocation/entities/roleSession/roleSessionName.js';

export type RoleSessionJob = RoleSessionSubject & {
  jobId: string;
  localPath: string;
  /** Names the review context whose progress the dashboard shows; null in an older job file. */
  mergeRequestId: string | null;
  worktreePath: string;
  roleSessions: RoleSessionRecord[];
  /** Set once the job ends its role sessions: no role session may be launched any more. */
  roleSessionsClosed: boolean;
};

export type RoleSessionJobLookup =
  | { status: 'found'; job: RoleSessionJob }
  | { status: 'not-found' }
  | { status: 'unusable'; reason: string };

export type RoleSessionRecordResult = { recorded: true } | { recorded: false; reason: string };

export type RecordedRoleSession = { jobId: string; record: RoleSessionRecord };

/** The per-job file the server writes while a review runs; role sessions are recorded in it. */
export interface RoleSessionJobGateway {
  find(jobId: string): RoleSessionJobLookup;
  recordRoleSession(jobId: string, record: RoleSessionRecord): RoleSessionRecordResult;
  /** Closes the job to new role sessions and returns the ones it recorded. */
  closeRoleSessions(jobId: string): RoleSessionRecord[];
  /** Role sessions recorded by the job files still present, i.e. by the active jobs. */
  listRecordedRoleSessions(): RecordedRoleSession[];
  /** Runs `work` while no other process launches a role session for the same job. */
  withExclusiveAccess<Result>(jobId: string, work: () => Promise<Result>): Promise<Result>;
}
