import type { ReviewActivityGateway } from '@/frontend/modules/notifications/entities/reviewNotification.gateway.js';
import type { ReviewNotificationPresenter } from '@/frontend/modules/notifications/interface-adapters/presenters/reviewNotification.presenter.js';
import type { DetectReviewNotificationsUseCase } from '@/frontend/modules/notifications/usecases/detectReviewNotifications.usecase.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { DesktopNotifier } from '@/frontend/shared/shell/browserPorts.js';

export type ReviewNotificationsControllerDependencies = {
  reviewActivity: ReviewActivityGateway;
  detectReviewNotifications: DetectReviewNotificationsUseCase;
  presenter: ReviewNotificationPresenter;
  notifier: Notifier;
  desktopNotifier: DesktopNotifier;
};

/** Legacy `dispatchReviewNotifications`: a toast, and a desktop notification when allowed. */
export class ReviewNotificationsController {
  constructor(private readonly dependencies: ReviewNotificationsControllerDependencies) {}

  start(): () => void {
    const { desktopNotifier } = this.dependencies;
    if (desktopNotifier.permission() === 'default') desktopNotifier.requestPermission();
    return this.dependencies.reviewActivity.onSnapshot((snapshot) => {
      for (const notification of this.dependencies.detectReviewNotifications.execute(snapshot)) {
        const viewModel = this.dependencies.presenter.present(notification);
        this.dependencies.notifier.notify(viewModel.toastMessage, viewModel.toastTone);
        if (desktopNotifier.permission() === 'granted') desktopNotifier.show(viewModel.desktop);
      }
    });
  }
}
