import type { ToastPresenter } from '@/frontend/modules/notifications/interface-adapters/presenters/toast.presenter.js';
import { toastView } from '@/frontend/modules/notifications/interface-adapters/views/toast.view.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type {
  NotificationAction,
  NotificationTone,
  Notifier,
  NotifyOptions,
} from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';

type ShownToast = {
  readonly id: number;
  readonly action: NotificationAction | null;
};

export type ToastRegionControllerDependencies = {
  presenter: ToastPresenter;
  scheduler: Scheduler;
  icons: IconRenderer;
};

/** The page `Notifier`: one toast at a time in `#toast-container`, dismissed after its duration. */
export class ToastRegionController implements Notifier {
  private root: ViewRoot | null = null;
  private shown: ShownToast | null = null;
  private nextToastId = 1;

  constructor(private readonly dependencies: ToastRegionControllerDependencies) {}

  mount(root: ViewRoot): () => void {
    this.root = root;
    const stopActions = delegateActions(root, 'click', {
      'toast-action': () => {
        const action = this.shown?.action ?? null;
        this.dismiss();
        action?.run();
      },
    });
    return () => {
      stopActions();
      this.root = null;
    };
  }

  notify(message: string, tone: NotificationTone, options: NotifyOptions = {}): void {
    const root = this.root;
    if (!root) return;
    const viewModel = this.dependencies.presenter.present({ message, tone, options });
    const toast: ShownToast = { id: this.nextToastId++, action: options.action ?? null };
    this.shown = toast;
    root.innerHTML = toastView(viewModel).toString();
    this.dependencies.icons.refresh();
    this.dependencies.scheduler.after(viewModel.durationMilliseconds, () => {
      if (this.shown?.id === toast.id) this.dismiss();
    });
  }

  private dismiss(): void {
    this.shown = null;
    if (this.root) this.root.innerHTML = '';
  }
}
