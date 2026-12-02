import {
  parseSessionId,
  type ClaudeSession,
} from '@/modules/claude-invocation/entities/claudeSession/claudeSession.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ClaudeSessionBuilder extends EntityBuilder<ClaudeSession, ClaudeSession> {
  constructor() {
    super({
      sessionId: parseSessionId('7c5dcf5d'),
      jobId: 'gitlab:owner/repo:42',
      jobType: 'review',
      localPath: '/tmp/project',
      mergeRequestId: 'gitlab-owner/repo-42',
      dispatchedAt: new Date('2026-05-22T10:00:00Z'),
      status: 'dispatched',
      failureReason: null,
    });
  }

  withSessionId(sessionId: ClaudeSession['sessionId']): this {
    this.props.sessionId = sessionId;
    return this;
  }

  withJobType(jobType: ClaudeSession['jobType']): this {
    this.props.jobType = jobType;
    return this;
  }

  withLocalPath(localPath: ClaudeSession['localPath']): this {
    this.props.localPath = localPath;
    return this;
  }

  build(): ClaudeSession {
    return structuredClone(this.props);
  }
}
