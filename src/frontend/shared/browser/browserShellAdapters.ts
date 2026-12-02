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

/** Calls `lucide.createIcons()` when the vendored Lucide script is loaded on `host` (the window). */
export class LucideIconRenderer implements IconRenderer {
  constructor(private readonly host: object) {}

  refresh(): void {
    const lucide: unknown = Reflect.get(this.host, 'lucide');
    if (typeof lucide !== 'object' || lucide === null) return;
    if (!('createIcons' in lucide) || typeof lucide.createIcons !== 'function') return;
    lucide.createIcons();
  }
}

export type PageWindow = {
  readonly location: { reload(): void };
  scrollTo(x: number, y: number): void;
};

export class BrowserPageControl implements PageControl {
  constructor(private readonly page: PageWindow) {}

  reload(): void {
    this.page.location.reload();
  }

  scrollToTop(): void {
    this.page.scrollTo(0, 0);
  }
}

export type ClipboardArea = { writeText(text: string): Promise<void> };

export class BrowserClipboard implements ClipboardWriter {
  constructor(private readonly clipboard: ClipboardArea | null) {}

  async write(text: string): Promise<void> {
    if (!this.clipboard) throw new Error('Clipboard unavailable');
    await this.clipboard.writeText(text);
  }
}

type ShownNotification = {
  addEventListener(type: string, listener: () => void): void;
  close(): void;
};

export type NotificationApi = {
  readonly permission: string;
  requestPermission(): Promise<unknown>;
  new (title: string, options: { body: string; tag: string; icon: string }): ShownNotification;
};

export type NotificationWindow = {
  focus(): void;
  open(url: string, target: string, features: string): unknown;
};

/** Legacy `maybeShowDesktopNotification`: a click focuses the page and opens the review URL. */
export class BrowserDesktopNotifier implements DesktopNotifier {
  constructor(
    private readonly notificationApi: NotificationApi | null,
    private readonly page: NotificationWindow,
  ) {}

  permission(): DesktopNotificationPermission {
    const permission = this.notificationApi?.permission ?? 'unsupported';
    return permission === 'granted' || permission === 'denied' || permission === 'default'
      ? permission
      : 'unsupported';
  }

  requestPermission(): void {
    if (this.permission() !== 'default') return;
    void this.askPermission();
  }

  private async askPermission(): Promise<void> {
    try {
      await this.notificationApi?.requestPermission();
    } catch {
      return;
    }
  }

  show(notification: DesktopNotification): void {
    if (!this.notificationApi) return;
    const shown = new this.notificationApi(notification.title, {
      body: notification.body,
      tag: notification.tag,
      icon: notification.iconUrl,
    });
    shown.addEventListener('click', () => {
      this.page.focus();
      if (notification.url) this.page.open(notification.url, '_blank', 'noopener');
      shown.close();
    });
  }
}

type PulsingElement = {
  readonly classList: { add(token: string): void; remove(token: string): void };
  getBoundingClientRect(): unknown;
};

function isPulsingElement(candidate: unknown): candidate is PulsingElement {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    'classList' in candidate &&
    'getBoundingClientRect' in candidate &&
    typeof candidate.getBoundingClientRect === 'function'
  );
}

/** Legacy `pulseElement`: removing the class, forcing a layout, then adding it replays the animation. */
export class BrowserVisualEffects implements VisualEffects {
  pulseFirstChild(element: ShellElement): void {
    const child: unknown = Reflect.get(element, 'firstElementChild');
    if (!isPulsingElement(child)) return;
    child.classList.remove('is-badge-pop');
    child.getBoundingClientRect();
    child.classList.add('is-badge-pop');
  }
}

const RIPPLE_LIFETIME_MILLISECONDS = 450;

/** Legacy `attachButtonRipples`: a ripple dot under the pointer on every enabled button. */
export function attachButtonRipples(root: Document, page: Window): void {
  root.addEventListener('pointerdown', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button || button.disabled) return;
    if (page.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = button.getBoundingClientRect();
    const ripple = root.createElement('span');
    ripple.className = 'ripple-dot';
    ripple.style.left = `${event.clientX - bounds.left}px`;
    ripple.style.top = `${event.clientY - bounds.top}px`;
    button.appendChild(ripple);
    page.setTimeout(() => ripple.remove(), RIPPLE_LIFETIME_MILLISECONDS);
  });
}
