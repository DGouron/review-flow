import type { LastSweepSummary } from '@/modules/worktree-management/entities/sweep/lastSweepSummary.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class LastSweepSummaryBuilder extends EntityBuilder<LastSweepSummary, LastSweepSummary> {
  constructor() {
    super({
      ranAt: new Date('2026-05-23T03:00:00.000Z'),
      removed: 0,
      failures: 0,
      scanned: 0,
    });
  }

  withRanAt(ranAt: LastSweepSummary['ranAt']): this {
    this.props.ranAt = ranAt;
    return this;
  }

  withRemoved(removed: LastSweepSummary['removed']): this {
    this.props.removed = removed;
    return this;
  }

  withFailures(failures: LastSweepSummary['failures']): this {
    this.props.failures = failures;
    return this;
  }

  withScanned(scanned: LastSweepSummary['scanned']): this {
    this.props.scanned = scanned;
    return this;
  }

  build(): LastSweepSummary {
    return structuredClone(this.props);
  }
}
