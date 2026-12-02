import type {
  DegradedReason,
  WorktreeHealth,
} from '@/modules/worktree-management/entities/worktree/worktreeHealth.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type WorktreeHealthProps = {
  reason: DegradedReason | null;
  detectedAt: Date;
};

export class WorktreeHealthBuilder extends EntityBuilder<WorktreeHealthProps, WorktreeHealth> {
  constructor() {
    super({ reason: null, detectedAt: new Date('2026-05-23T12:00:00.000Z') });
  }

  withStaleReason(ageMs: number, thresholdMs: number): this {
    this.props.reason = { kind: 'stale', ageMs, thresholdMs };
    return this;
  }

  withOrphanGitLock(lockPath: string, lockAgeMs: number): this {
    this.props.reason = { kind: 'orphan-git-lock', lockPath, lockAgeMs };
    return this;
  }

  withUnresolvedConflict(): this {
    this.props.reason = { kind: 'unresolved-conflict' };
    return this;
  }

  withDetectedAt(detectedAt: Date): this {
    this.props.detectedAt = new Date(detectedAt);
    return this;
  }

  build(): WorktreeHealth {
    if (this.props.reason === null) {
      return { status: 'healthy' };
    }
    return {
      status: 'degraded',
      reason: structuredClone(this.props.reason),
      detectedAt: new Date(this.props.detectedAt),
    };
  }
}
