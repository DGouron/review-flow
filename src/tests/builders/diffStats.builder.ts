import type { DiffStats } from '@/modules/shared-kernel/entities/diffStats/diffStats.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class DiffStatsBuilder extends EntityBuilder<DiffStats, DiffStats> {
  constructor() {
    super({ commitsCount: 3, additions: 150, deletions: 30 });
  }

  withCommitsCount(commitsCount: DiffStats['commitsCount']): this {
    this.props.commitsCount = commitsCount;
    return this;
  }

  withAdditions(additions: DiffStats['additions']): this {
    this.props.additions = additions;
    return this;
  }

  withDeletions(deletions: DiffStats['deletions']): this {
    this.props.deletions = deletions;
    return this;
  }

  build(): DiffStats {
    return structuredClone(this.props);
  }
}
