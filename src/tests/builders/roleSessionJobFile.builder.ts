import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type RoleSessionEntry = { sessionId: string; role: string; launchedAt: string; audits?: string[] };

type RoleSessionJobFile = {
  jobId: string;
  localPath: string;
  mergeRequestId: string;
  jobType: 'review' | 'followup';
  platform: string;
  projectPath: string;
  sourceBranch: string;
  targetBranch: string;
  timestamp: string;
  mrNumber: number;
  worktreePath: string;
  roleSessions?: RoleSessionEntry[];
};

/** The job file as the server writes it in ~/.claude-review/jobs while a review runs. */
export class RoleSessionJobFileBuilder extends EntityBuilder<
  RoleSessionJobFile,
  RoleSessionJobFile
> {
  constructor() {
    super({
      jobId: 'github:acme/app:2111',
      localPath: '/home/ai/projects/acme-app',
      mergeRequestId: 'github-acme/app-2111',
      jobType: 'review',
      platform: 'github',
      projectPath: 'acme/app',
      sourceBranch: 'feat/checkout',
      targetBranch: 'master',
      timestamp: '2026-11-27T08:55:00.000Z',
      mrNumber: 2111,
      worktreePath: '/home/ai/.reviewflow/worktrees/github-acme-app-2111',
    });
  }

  withJobId(jobId: string): this {
    this.props.jobId = jobId;
    return this;
  }

  withLocalPath(localPath: string): this {
    this.props.localPath = localPath;
    return this;
  }

  withJobType(jobType: RoleSessionJobFile['jobType']): this {
    this.props.jobType = jobType;
    return this;
  }

  withMrNumber(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  withWorktreePath(worktreePath: string): this {
    this.props.worktreePath = worktreePath;
    return this;
  }

  withRoleSessions(roleSessions: RoleSessionEntry[]): this {
    this.props.roleSessions = structuredClone(roleSessions);
    return this;
  }

  build(): RoleSessionJobFile {
    return structuredClone(this.props);
  }
}
