import type {
  LoadingSource,
  LoadingTracker,
  NotificationTone,
  Notifier,
  NotifyOptions,
  PriorityItems,
  SessionActionType,
  SessionActivity,
} from '@/frontend/shared/shell/activityPorts.js';
import type {
  ClipboardWriter,
  DesktopNotification,
  DesktopNotificationPermission,
  DesktopNotifier,
  IconRenderer,
  PageControl,
  VisualEffects,
} from '@/frontend/shared/shell/browserPorts.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

export class CountingIconRenderer implements IconRenderer {
  refreshCount = 0;

  refresh(): void {
    this.refreshCount += 1;
  }
}

export class RecordingPageControl implements PageControl {
  reloadCount = 0;
  scrollToTopCount = 0;

  reload(): void {
    this.reloadCount += 1;
  }

  scrollToTop(): void {
    this.scrollToTopCount += 1;
  }
}

export class RecordingClipboard implements ClipboardWriter {
  written: string[] = [];
  failure: Error | null = null;

  async write(text: string): Promise<void> {
    if (this.failure) throw this.failure;
    this.written.push(text);
  }
}

export class RecordingDesktopNotifier implements DesktopNotifier {
  currentPermission: DesktopNotificationPermission = 'granted';
  permissionRequests = 0;
  shown: DesktopNotification[] = [];

  permission(): DesktopNotificationPermission {
    return this.currentPermission;
  }

  requestPermission(): void {
    this.permissionRequests += 1;
  }

  show(notification: DesktopNotification): void {
    this.shown.push(notification);
  }
}

export class RecordingVisualEffects implements VisualEffects {
  pulsed: ShellElement[] = [];

  pulseFirstChild(element: ShellElement): void {
    this.pulsed.push(element);
  }
}

export type RecordedNotification = {
  readonly message: string;
  readonly tone: NotificationTone;
  readonly options: NotifyOptions;
};

export class RecordingNotifier implements Notifier {
  notifications: RecordedNotification[] = [];

  notify(message: string, tone: NotificationTone, options: NotifyOptions = {}): void {
    this.notifications.push({ message, tone, options });
  }

  messages(): string[] {
    return this.notifications.map((notification) => notification.message);
  }
}

export class RecordingSessionActivity implements SessionActivity {
  actions: SessionActionType[] = [];
  priorityItems: PriorityItems[] = [];

  trackAction(actionType: SessionActionType): void {
    this.actions.push(actionType);
  }

  trackPriorityItems(items: PriorityItems): void {
    this.priorityItems.push(items);
  }
}

export class RecordingLoadingTracker implements LoadingTracker {
  events: string[] = [];

  start(source: LoadingSource): void {
    this.events.push(`start:${source}`);
  }

  finish(source: LoadingSource): void {
    this.events.push(`finish:${source}`);
  }
}
