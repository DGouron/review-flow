import type {
  DegradedWorktree,
  Worktree,
  WorktreeGroup,
  WorktreePool,
} from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

const ACTIVE_WORKTREE: Worktree = {
  mrNumber: 42,
  path: '/srv/reviewflow/worktrees/gitlab-acme-api-42',
  ageSeconds: 1800,
  sizeBytes: 780_976_128,
  status: 'active',
};

const IDLE_WORKTREE: Worktree = {
  mrNumber: 7,
  path: '/srv/reviewflow/worktrees/gitlab-acme-api-7',
  ageSeconds: 3 * 86_400,
  sizeBytes: null,
  status: 'idle',
};

/** The pool of `GET /api/worktrees`; the built object is also the JSON body the server answers. */
export class WorktreePoolBuilder extends EntityBuilder<Mutable<WorktreePool>, WorktreePool> {
  constructor() {
    super({
      totalCount: 2,
      totalSizeBytes: 780_976_128,
      activeCount: 1,
      idleCount: 1,
      staleCount: 0,
      nextSweepAt: '2026-12-02T12:05:00.000Z',
      lastSweep: { ranAt: '2026-12-02T06:00:00.000Z', removed: 3, failures: 0 },
      groups: [
        {
          platform: 'gitlab',
          projectPath: 'acme/api',
          worktrees: [ACTIVE_WORKTREE, IDLE_WORKTREE],
        },
      ],
      degradedCount: 0,
      degraded: [],
    });
  }

  empty(): this {
    this.props.totalCount = 0;
    this.props.totalSizeBytes = 0;
    this.props.activeCount = 0;
    this.props.idleCount = 0;
    this.props.groups = [];
    return this;
  }

  withActiveCount(activeCount: number): this {
    this.props.activeCount = activeCount;
    return this;
  }

  withGroups(groups: readonly WorktreeGroup[]): this {
    this.props.groups = structuredClone([...groups]);
    return this;
  }

  withNeverSwept(): this {
    this.props.lastSweep = null;
    return this;
  }

  withNextSweepAt(nextSweepAt: string): this {
    this.props.nextSweepAt = nextSweepAt;
    return this;
  }

  withDegradedWorktree(mrNumber = 42): this {
    const degradedWorktree: DegradedWorktree = {
      platform: 'gitlab',
      projectPath: 'acme/api',
      mrNumber,
      reasonLabel: 'Lock git orphelin depuis 3h',
      recommendedAction: 'Cleanup forcé recommandé',
    };
    this.props.degraded = [...this.props.degraded, degradedWorktree];
    this.props.degradedCount = this.props.degraded.length;
    return this;
  }

  build(): WorktreePool {
    return structuredClone(this.props);
  }
}
