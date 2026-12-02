/** What a queue action ended with; the notice presenter puts it into the legacy toast or alert. */
export type QueueActionOutcome =
  | { readonly kind: 'followupRequested'; readonly mrNumber: string | null }
  | { readonly kind: 'followupRefused'; readonly error: string | null }
  | { readonly kind: 'followupUnreachable' }
  | { readonly kind: 'nudged'; readonly nudgedCount: number; readonly failed: boolean }
  | { readonly kind: 'nudgeUnreachable' }
  | { readonly kind: 'parked'; readonly parkedIds: readonly string[] }
  | { readonly kind: 'parkFailed' }
  | { readonly kind: 'unparked'; readonly unparkedIds: readonly string[] }
  | { readonly kind: 'unparkFailed' }
  | { readonly kind: 'syncNeedsProject' }
  | { readonly kind: 'synced' }
  | { readonly kind: 'syncRefused'; readonly error: string | null }
  | { readonly kind: 'syncUnreachable' }
  | { readonly kind: 'reviewCancelled' }
  | { readonly kind: 'reviewAlreadyCompleted' }
  | { readonly kind: 'cancelRefused'; readonly error: string | null }
  | { readonly kind: 'markedAsMerged' }
  | { readonly kind: 'markAsMergedRefused'; readonly error: string | null }
  | {
      readonly kind: 'dormantClosed';
      readonly closedCount: number;
      readonly failed: boolean;
      readonly error: string | null;
    }
  | { readonly kind: 'dormantCloseUnreachable' }
  | { readonly kind: 'pendingConfirmed' }
  | { readonly kind: 'pendingConfirmRefused'; readonly message: string | null }
  | { readonly kind: 'pendingDismissed' }
  | { readonly kind: 'pendingDismissRefused'; readonly message: string | null }
  | { readonly kind: 'forceLaunched' }
  | { readonly kind: 'forceLaunchRefused'; readonly error: string | null }
  | { readonly kind: 'reviewFileDeleted' }
  | { readonly kind: 'reviewFileDeleteRefused'; readonly error: string | null }
  | { readonly kind: 'reviewFileDeleteUnreachable' };
