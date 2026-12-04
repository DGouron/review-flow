import { composeNotifications } from '@/frontend/modules/notifications/notifications.composition.js';
import { notificationsTranslations } from '@/frontend/modules/notifications/notifications.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingDesktopNotifier,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

function notifications() {
  const scheduler = new ManualScheduler();
  const reviewJobs = new ObservableValue<ReviewJobsSnapshot>({
    activeReviews: [],
    recentReviews: [],
  });
  const desktopNotifier = new RecordingDesktopNotifier();
  const module = composeNotifications({
    scheduler,
    translator: new DictionaryTranslator('en', [notificationsTranslations]),
    reviewJobs,
    desktopNotifier,
    icons: new CountingIconRenderer(),
  });
  const root = new FakeShellElement('shell-toast-region');
  module.toastRegion.mount(root);
  return { scheduler, reviewJobs, desktopNotifier, module, root };
}

describe('ToastRegionController', () => {
  it('shows one toast at a time and dismisses it after its duration', () => {
    const { module, root, scheduler } = notifications();

    module.toastRegion.notify('First', 'info');
    scheduler.advanceBy(3000);
    module.toastRegion.notify('Second', 'success');
    scheduler.advanceBy(300);
    const afterFirstTimeout = root.innerHTML;
    scheduler.advanceBy(2900);

    expect(afterFirstTimeout).toContain('Second');
    expect(afterFirstTimeout).not.toContain('First');
    expect(root.innerHTML).toBe('');
  });

  it('runs the toast action and dismisses the toast', () => {
    const { module, root } = notifications();
    const undone: string[] = [];
    module.toastRegion.notify('Parked 3 PRs', 'success', {
      durationMilliseconds: 6000,
      action: { label: 'Undo', run: () => undone.push('undo') },
    });

    root.clickAction('toast-action');

    expect(undone).toEqual(['undo']);
    expect(root.innerHTML).toBe('');
  });
});

describe('ReviewNotificationsController', () => {
  it('asks the desktop permission while undecided', () => {
    const { module, desktopNotifier } = notifications();
    desktopNotifier.currentPermission = 'default';

    module.reviewNotifications.start();

    expect(desktopNotifier.permissionRequests).toBe(1);
  });

  it('toasts and raises a desktop notification for a review turning running, not for the first snapshot', () => {
    const { module, reviewJobs, root, desktopNotifier } = notifications();
    module.reviewNotifications.start();
    const review = new ReviewJobPayloadBuilder().withMergeRequest(42);
    reviewJobs.set({ activeReviews: [review.build()], recentReviews: [] });
    const afterFirstSnapshot = root.innerHTML;

    reviewJobs.set({ activeReviews: [review.running().build()], recentReviews: [] });

    expect(afterFirstSnapshot).toBe('');
    expect(root.innerHTML).toContain('Review started for !42');
    expect(desktopNotifier.shown.map((notification) => notification.title)).toEqual([
      '🔍 Review · !42',
    ]);
  });

  it('only toasts when the desktop permission is not granted', () => {
    const { module, reviewJobs, root, desktopNotifier } = notifications();
    desktopNotifier.currentPermission = 'denied';
    module.reviewNotifications.start();
    reviewJobs.set({ activeReviews: [], recentReviews: [] });

    reviewJobs.set({
      activeReviews: [],
      recentReviews: [new ReviewJobPayloadBuilder().withMergeRequest(7).failed().build()],
    });

    expect(root.innerHTML).toContain('Review failed for !7');
    expect(root.innerHTML).toContain('shell-toast--error');
    expect(desktopNotifier.shown).toEqual([]);
  });

  it('stops notifying once stopped', () => {
    const { module, reviewJobs, root } = notifications();
    const stop = module.reviewNotifications.start();
    reviewJobs.set({ activeReviews: [], recentReviews: [] });

    stop();
    reviewJobs.set({
      activeReviews: [],
      recentReviews: [new ReviewJobPayloadBuilder().completed().build()],
    });

    expect(root.innerHTML).toBe('');
  });
});
