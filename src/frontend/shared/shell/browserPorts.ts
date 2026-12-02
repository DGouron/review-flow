import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

/** Replaces every pending `<i data-lucide="…">` with its icon (legacy `refreshIcons`). */
export interface IconRenderer {
  refresh(): void;
}

export interface PageControl {
  reload(): void;
  scrollToTop(): void;
}

export interface ClipboardWriter {
  write(text: string): Promise<void>;
}

export type DesktopNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export type DesktopNotification = {
  readonly title: string;
  readonly body: string;
  readonly tag: string;
  readonly iconUrl: string;
  /** Opened in a new tab when the notification is clicked. */
  readonly url: string | null;
};

export interface DesktopNotifier {
  permission(): DesktopNotificationPermission;
  requestPermission(): void;
  show(notification: DesktopNotification): void;
}

export interface VisualEffects {
  /** Replays the `is-badge-pop` animation on the first child of `element`. */
  pulseFirstChild(element: ShellElement): void;
}
