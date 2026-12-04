import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';

/**
 * Queue → PR detail panel. The review queue requests it, the PR detail lot (249) subscribes.
 *
 * - `select`: a row was clicked or chosen with `Enter` (legacy `selectMergeRequest`): open the side
 *   drawer on its `pr` tab and render the row.
 * - `explain`: the row's Explain button (legacy `explainMergeRequest`): same, and ask for its brief.
 * - `refresh`: the selected row has new data (legacy re-rendered the panel on every queue render):
 *   update the panel when it shows this row; never open the drawer.
 * - `clear`: the selection is gone (project switch, overview, row left the queue): the panel has no row.
 */
export type PullRequestDetailRequest =
  | {
      readonly reason: 'select' | 'explain' | 'refresh';
      /** The project whose tracking the row comes from; `null` before a project config loaded. */
      readonly projectPath: string | null;
      readonly row: PullRequestRow;
      /** The rows of the visible queue page, in order (legacy drawer step buttons). */
      readonly pageRowIds: readonly string[];
      /**
       * The `/api/mr-tracking` record the row comes from, as the server sent it (`null` for a
       * pending review or an untracked review): unvalidated, the receiver validates what it reads.
       */
      readonly trackedMergeRequest: Readonly<Record<string, unknown>> | null;
    }
  | { readonly reason: 'clear' };
