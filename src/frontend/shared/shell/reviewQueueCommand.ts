/**
 * PR detail drawer → review queue (lot 249 → lot 248). The drawer renders buttons whose behavior
 * belongs to the queue (legacy: one document-level handler for both); it asks the queue to run it.
 *
 * - `followup`, `park`, `unpark`: the queue's own row actions (requests, toasts, undo, reload).
 * - `markMerged`: the queue opens its `#mark-merged-modal` (legacy `showMarkMergedModal`).
 * - `stepSelection`: drawer `↑` / `↓` (legacy `stepDrawerSelection`): select the adjacent page row
 *   of the selected row, else of the cursor.
 * - `selectCursorRow`: header `Ember` on the queue without a selection (legacy `open-ember`).
 * - `reloadTracking`: the merge request sheet approved a pull request (legacy `approveMr`).
 */
export type ReviewQueueCommand =
  | { readonly kind: 'followup' | 'park' | 'unpark'; readonly mrId: string }
  | { readonly kind: 'markMerged'; readonly mrId: string; readonly mrNumber: number }
  | { readonly kind: 'stepSelection'; readonly step: number }
  | { readonly kind: 'selectCursorRow' }
  | { readonly kind: 'reloadTracking' };
