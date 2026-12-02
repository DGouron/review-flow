import type { ToastViewModel } from '@/frontend/modules/notifications/interface-adapters/viewModels/notifications.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { NotificationTone, NotifyOptions } from '@/frontend/shared/shell/activityPorts.js';

export const DEFAULT_TOAST_DURATION_MILLISECONDS = 3200;

export type ToastInput = {
  readonly message: string;
  readonly tone: NotificationTone;
  readonly options: NotifyOptions;
};

/** Legacy `showToast`: only errors look different; the message comes translated from the caller. */
export class ToastPresenter implements Presenter<ToastInput, ToastViewModel> {
  present(input: ToastInput): ToastViewModel {
    const isError = input.tone === 'error';
    return {
      className: isError ? 'shell-toast shell-toast--error' : 'shell-toast',
      role: isError ? 'alert' : 'status',
      durationMilliseconds:
        input.options.durationMilliseconds ?? DEFAULT_TOAST_DURATION_MILLISECONDS,
      iconName: isError ? 'alert-circle' : 'check',
      message: input.message,
      actionLabel: input.options.action?.label || null,
    };
  }
}
