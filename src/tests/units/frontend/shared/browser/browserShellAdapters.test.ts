import type {
  NotificationApi,
  NotificationWindow,
} from '@/frontend/shared/browser/browserShellAdapters.js';
import {
  BrowserClipboard,
  BrowserDesktopNotifier,
  BrowserPageControl,
  BrowserVisualEffects,
  LucideIconRenderer,
} from '@/frontend/shared/browser/browserShellAdapters.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';

class RecordingPage implements NotificationWindow {
  focusCount = 0;
  opened: string[] = [];

  focus(): void {
    this.focusCount += 1;
  }

  open(url: string, target: string, features: string): unknown {
    this.opened.push(`${url} ${target} ${features}`);
    return null;
  }
}

function fakeNotificationApi(permission: string) {
  const shown: Array<{ title: string; clickListeners: Array<() => void>; closed: boolean }> = [];
  let permissionRequests = 0;
  class FakeNotification {
    static readonly permission = permission;
    static async requestPermission(): Promise<unknown> {
      permissionRequests += 1;
      throw new Error('blocked');
    }
    private readonly record: { title: string; clickListeners: Array<() => void>; closed: boolean };
    constructor(title: string) {
      this.record = { title, clickListeners: [], closed: false };
      shown.push(this.record);
    }
    addEventListener(_type: string, listener: () => void): void {
      this.record.clickListeners.push(listener);
    }
    close(): void {
      this.record.closed = true;
    }
  }
  const api: NotificationApi = FakeNotification;
  return { api, shown, permissionRequests: () => permissionRequests };
}

describe('browser shell adapters', () => {
  it('refreshes Lucide icons only when the library is loaded', () => {
    const created: string[] = [];

    new LucideIconRenderer({ lucide: { createIcons: () => created.push('icons') } }).refresh();
    new LucideIconRenderer({}).refresh();
    new LucideIconRenderer({ lucide: { other: true } }).refresh();

    expect(created).toEqual(['icons']);
  });

  it('reloads and scrolls the page', () => {
    const calls: string[] = [];
    const control = new BrowserPageControl({
      location: { reload: () => calls.push('reload') },
      scrollTo: (x, y) => calls.push(`scroll ${x} ${y}`),
    });

    control.reload();
    control.scrollToTop();

    expect(calls).toEqual(['reload', 'scroll 0 0']);
  });

  it('writes to the clipboard, and rejects without one', async () => {
    const written: string[] = [];
    await new BrowserClipboard({ writeText: async (text) => void written.push(text) }).write(
      'npm i',
    );

    expect(written).toEqual(['npm i']);
    await expect(new BrowserClipboard(null).write('npm i')).rejects.toThrow(
      'Clipboard unavailable',
    );
  });

  it('shows a desktop notification that focuses the page and opens the review on click', () => {
    const { api, shown } = fakeNotificationApi('granted');
    const page = new RecordingPage();
    const notifier = new BrowserDesktopNotifier(api, page);

    notifier.show({
      title: 'Review',
      body: 'feat',
      tag: 't',
      iconUrl: 'data:',
      url: 'https://x/42',
    });
    shown[0].clickListeners.forEach((listener) => listener());

    expect(notifier.permission()).toBe('granted');
    expect(page.focusCount).toBe(1);
    expect(page.opened).toEqual(['https://x/42 _blank noopener']);
    expect(shown[0].closed).toBe(true);
  });

  it('asks the permission only while undecided and survives a refusal', async () => {
    const undecided = fakeNotificationApi('default');
    const granted = fakeNotificationApi('granted');

    new BrowserDesktopNotifier(undecided.api, new RecordingPage()).requestPermission();
    new BrowserDesktopNotifier(granted.api, new RecordingPage()).requestPermission();
    await flushPendingWork();

    expect(undecided.permissionRequests()).toBe(1);
    expect(granted.permissionRequests()).toBe(0);
  });

  it('is unsupported without the Notification API', () => {
    const notifier = new BrowserDesktopNotifier(null, new RecordingPage());

    notifier.show({ title: 'Review', body: '', tag: 't', iconUrl: '', url: null });

    expect(notifier.permission()).toBe('unsupported');
    expect(
      new BrowserDesktopNotifier(
        fakeNotificationApi('weird').api,
        new RecordingPage(),
      ).permission(),
    ).toBe('unsupported');
  });

  it('replays the badge pop on the first child, when it is an element', () => {
    const badge = new FakeShellElement('header-capacity-badge is-badge-pop');
    const layouts: string[] = [];
    const slot = Object.assign(new FakeShellElement(), {
      firstElementChild: Object.assign(badge, {
        getBoundingClientRect: () => layouts.push('layout'),
      }),
    });

    new BrowserVisualEffects().pulseFirstChild(slot);
    new BrowserVisualEffects().pulseFirstChild(new FakeShellElement());

    expect(layouts).toEqual(['layout']);
    expect(badge.classList.contains('is-badge-pop')).toBe(true);
  });
});
