import { ReviewNotificationsController } from '@/frontend/modules/notifications/interface-adapters/controllers/reviewNotifications.controller.js';
import { ToastRegionController } from '@/frontend/modules/notifications/interface-adapters/controllers/toastRegion.controller.js';
import { ReviewActivityRealtimeGateway } from '@/frontend/modules/notifications/interface-adapters/gateways/reviewActivity.realtime.gateway.js';
import { ReviewNotificationPresenter } from '@/frontend/modules/notifications/interface-adapters/presenters/reviewNotification.presenter.js';
import { ToastPresenter } from '@/frontend/modules/notifications/interface-adapters/presenters/toast.presenter.js';
import { DetectReviewNotificationsUseCase } from '@/frontend/modules/notifications/usecases/detectReviewNotifications.usecase.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';
import type { DesktopNotifier, IconRenderer } from '@/frontend/shared/shell/browserPorts.js';

export type NotificationsModuleDependencies = {
  scheduler: Scheduler;
  translator: Translator;
  reviewJobs: ReviewJobsFeed;
  desktopNotifier: DesktopNotifier;
  icons: IconRenderer;
};

export type NotificationsModule = {
  /** Also the page `Notifier` once mounted on `#toast-container`. */
  readonly toastRegion: ToastRegionController;
  readonly reviewNotifications: ReviewNotificationsController;
};

export function composeNotifications(
  dependencies: NotificationsModuleDependencies,
): NotificationsModule {
  const toastRegion = new ToastRegionController({
    presenter: new ToastPresenter(),
    scheduler: dependencies.scheduler,
    icons: dependencies.icons,
  });
  const reviewNotifications = new ReviewNotificationsController({
    reviewActivity: new ReviewActivityRealtimeGateway(dependencies.reviewJobs),
    detectReviewNotifications: new DetectReviewNotificationsUseCase(),
    presenter: new ReviewNotificationPresenter(dependencies.translator),
    notifier: toastRegion,
    desktopNotifier: dependencies.desktopNotifier,
  });
  return { toastRegion, reviewNotifications };
}
