import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';

/** What the other views read of the queue rows (legacy `lastQueueModel.allRows`). */
export function queueRowSummariesOf(
  rows: readonly PullRequestRow[],
): readonly ReviewQueueRowSummary[] {
  return rows.map((row) => ({
    lane: row.lane,
    authorUsername: row.author?.username ?? null,
    slaState: row.sla?.state ?? null,
  }));
}
