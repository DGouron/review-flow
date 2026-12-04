import type { RoleSessionJob } from '@/modules/claude-invocation/entities/roleSession/roleSessionJob.gateway.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class RoleSessionJobBuilder extends EntityBuilder<RoleSessionJob, RoleSessionJob> {
  constructor() {
    super({
      jobId: 'github:acme/app:2111',
      jobType: 'review',
      mergeRequestNumber: 2111,
      mergeRequestId: 'github-acme/app-2111',
      localPath: '/home/ai/projects/acme-app',
      worktreePath: '/home/ai/.reviewflow/worktrees/github-acme-app-2111',
      roleSessions: [],
      roleSessionsClosed: false,
    });
  }

  withJobId(jobId: RoleSessionJob['jobId']): this {
    this.props.jobId = jobId;
    return this;
  }

  withMergeRequestId(mergeRequestId: RoleSessionJob['mergeRequestId']): this {
    this.props.mergeRequestId = mergeRequestId;
    return this;
  }

  withWorktreePath(worktreePath: RoleSessionJob['worktreePath']): this {
    this.props.worktreePath = worktreePath;
    return this;
  }

  withRoleSessions(roleSessions: RoleSessionJob['roleSessions']): this {
    this.props.roleSessions = structuredClone(roleSessions);
    return this;
  }

  withRoleSessionsClosed(roleSessionsClosed: RoleSessionJob['roleSessionsClosed']): this {
    this.props.roleSessionsClosed = roleSessionsClosed;
    return this;
  }

  build(): RoleSessionJob {
    return structuredClone(this.props);
  }
}
