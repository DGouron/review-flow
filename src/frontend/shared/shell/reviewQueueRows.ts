import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';

/** A review queue row as the other views read it (legacy `lastQueueModel.allRows`). */
export type ReviewQueueRowSummary = {
  readonly lane: string;
  readonly authorUsername: string | null;
  /** The row's SLA state (`breach`, …), `null` when the row has none. */
  readonly slaState: string | null;
};

/**
 * Shell port: the review queue (lot 248) publishes every row after each rebuild, `[]` on the
 * overview; the team view (lot 250) counts them per author, lane and SLA state.
 */
export interface ReviewQueueRowsPort extends ReadableValue<readonly ReviewQueueRowSummary[]> {
  publish(rows: readonly ReviewQueueRowSummary[]): void;
}

export class ReviewQueueRowsChannel
  extends ObservableValue<readonly ReviewQueueRowSummary[]>
  implements ReviewQueueRowsPort
{
  constructor() {
    super([]);
  }

  publish(rows: readonly ReviewQueueRowSummary[]): void {
    this.set(rows);
  }
}
