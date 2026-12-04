import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewQueueRowSummaryBuilder extends EntityBuilder<
  Mutable<ReviewQueueRowSummary>,
  ReviewQueueRowSummary
> {
  constructor() {
    super({ lane: 'approve', authorUsername: 'claire', slaState: 'ok' });
  }

  inLane(lane: string): this {
    this.props.lane = lane;
    return this;
  }

  byAuthor(username: string): this {
    this.props.authorUsername = username;
    return this;
  }

  withoutAuthor(): this {
    this.props.authorUsername = null;
    return this;
  }

  breachingSla(): this {
    this.props.slaState = 'breach';
    return this;
  }

  withoutSla(): this {
    this.props.slaState = null;
    return this;
  }

  build(): ReviewQueueRowSummary {
    return structuredClone(this.props);
  }
}
