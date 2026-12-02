import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import type { NotificationTone } from '@/frontend/shared/shell/activityPorts.js';

export const UNDO_PARK_DURATION_MILLISECONDS = 6000;

/** A toast (legacy `showToast`) or a blocking alert (legacy `alert`). */
export type QueueNotice =
  | {
      readonly channel: 'toast';
      readonly message: string;
      readonly tone: NotificationTone;
      /** The `Undo` label of the park toast, which also lasts 6 s. */
      readonly undoLabel: string | null;
    }
  | { readonly channel: 'alert'; readonly message: string };

/** Every message an action leaves, worded as legacy (some were French-only, kept so). */
export class QueueNoticePresenter implements Presenter<QueueActionOutcome, readonly QueueNotice[]> {
  constructor(private readonly translator: Translator) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`reviewQueue.${key}`, parameters);
  }

  private toast(message: string, tone: NotificationTone): QueueNotice {
    return { channel: 'toast', message, tone, undoLabel: null };
  }

  /** Legacy concatenated the server error as is, `undefined` included. */
  private withDetail(key: string, error: string | null): string {
    return `${this.text(key)}: ${error ?? 'undefined'}`;
  }

  present(outcome: QueueActionOutcome): readonly QueueNotice[] {
    switch (outcome.kind) {
      case 'followupRequested':
        return [
          this.toast(
            this.text('notify.followupRequested', { mrNumber: outcome.mrNumber ?? '?' }),
            'info',
          ),
        ];
      case 'followupRefused':
        return [
          { channel: 'alert', message: this.withDetail('error.triggerFollowup', outcome.error) },
        ];
      case 'followupUnreachable':
        return [{ channel: 'alert', message: this.text('error.triggerFollowup') }];
      case 'nudged':
        return [
          ...(outcome.nudgedCount > 0
            ? [this.toast(this.text('toast.nudged', { count: outcome.nudgedCount }), 'success')]
            : []),
          ...(outcome.failed ? [this.toast(this.text('toast.nudgeFailed'), 'error')] : []),
        ];
      case 'nudgeUnreachable':
        return [this.toast(this.text('toast.nudgeFailed'), 'error')];
      case 'parked':
        return [
          {
            channel: 'toast',
            message: this.text('toast.parked', { count: outcome.parkedIds.length }),
            tone: 'success',
            undoLabel: this.text('action.undo'),
          },
        ];
      case 'parkFailed':
        return [this.toast(this.text('toast.parkFailed'), 'error')];
      case 'unparked':
        return [
          this.toast(this.text('toast.unparked', { count: outcome.unparkedIds.length }), 'success'),
        ];
      case 'unparkFailed':
        return [this.toast(this.text('toast.unparkFailed'), 'error')];
      case 'syncNeedsProject':
        return [this.toast(this.text('error.projectNotLoaded'), 'error')];
      case 'synced':
        return [];
      case 'syncRefused':
        return [this.toast(this.withDetail('error.syncThreads', outcome.error), 'error')];
      case 'syncUnreachable':
        return [this.toast(this.text('error.syncThreads'), 'error')];
      case 'reviewCancelled':
        return [this.toast(this.text('success.reviewCancelled'), 'success')];
      case 'reviewAlreadyCompleted':
        return [this.toast(this.text('success.reviewAlreadyCompleted'), 'info')];
      case 'cancelRefused':
        return [this.toast(outcome.error ?? this.text('error.cancelReview'), 'error')];
      case 'markedAsMerged':
        return [this.toast(this.text('success.markedAsMerged'), 'success')];
      case 'markAsMergedRefused':
        return [this.toast(outcome.error ?? this.text('error.markAsMerged'), 'error')];
      case 'dormantClosed':
        return [
          ...(outcome.closedCount > 0
            ? [this.toast(this.text('toast.closed', { count: outcome.closedCount }), 'success')]
            : []),
          ...(outcome.failed
            ? [this.toast(outcome.error ?? this.text('dormantClose.failed'), 'error')]
            : []),
        ];
      case 'dormantCloseUnreachable':
        return [this.toast(this.text('dormantClose.failed'), 'error')];
      case 'pendingConfirmed':
        return [this.toast(this.text('pending.confirmed'), 'info')];
      case 'pendingConfirmRefused':
        return [this.toast(outcome.message ?? this.text('pending.confirmFailed'), 'error')];
      case 'pendingDismissed':
        return [this.toast(this.text('pending.dismissed'), 'info')];
      case 'pendingDismissRefused':
        return [this.toast(outcome.message ?? this.text('pending.dismissFailed'), 'error')];
      case 'forceLaunched':
        return [this.toast(this.text('toast.forceLaunched'), 'success')];
      case 'forceLaunchRefused':
        return [this.toast(outcome.error ?? this.text('toast.forceLaunchFailed'), 'error')];
      case 'reviewFileDeleted':
        return [];
      case 'reviewFileDeleteRefused':
        return [
          { channel: 'alert', message: this.withDetail('error.deleteReview', outcome.error) },
        ];
      case 'reviewFileDeleteUnreachable':
        return [{ channel: 'alert', message: this.text('error.deleteReview') }];
    }
  }
}
