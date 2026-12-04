import type { NotificationTone } from '@/frontend/shared/shell/activityPorts.js';
import type { DesktopNotification } from '@/frontend/shared/shell/browserPorts.js';

export type ToastViewModel = {
  readonly className: string;
  readonly role: 'alert' | 'status';
  readonly durationMilliseconds: number;
  readonly iconName: 'alert-circle' | 'check';
  readonly message: string;
  readonly actionLabel: string | null;
};

export type ReviewNotificationViewModel = {
  readonly toastMessage: string;
  readonly toastTone: NotificationTone;
  readonly desktop: DesktopNotification;
};
