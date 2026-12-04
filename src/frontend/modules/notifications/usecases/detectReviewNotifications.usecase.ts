import type { NotifiedReviewsSnapshot } from '@/frontend/modules/notifications/entities/reviewNotification.gateway.js';
import type {
  NotificationMemory,
  ReviewNotification,
} from '@/frontend/modules/notifications/entities/reviewNotification.js';
import {
  collectReviewNotifications,
  EMPTY_NOTIFICATION_MEMORY,
} from '@/frontend/modules/notifications/entities/reviewNotification.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class DetectReviewNotificationsUseCase implements UseCase<
  NotifiedReviewsSnapshot,
  readonly ReviewNotification[]
> {
  private memory: NotificationMemory = EMPTY_NOTIFICATION_MEMORY;

  execute(snapshot: NotifiedReviewsSnapshot): readonly ReviewNotification[] {
    const collected = collectReviewNotifications(
      this.memory,
      snapshot.activeReviews,
      snapshot.recentReviews,
    );
    this.memory = collected.memory;
    return collected.notifications;
  }
}
