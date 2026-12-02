import {
  collectReviewNotifications,
  EMPTY_NOTIFICATION_MEMORY,
  sizeCategory,
} from '@/frontend/modules/notifications/entities/reviewNotification.js';
import { NotifiedReviewBuilder } from '@/tests/builders/frontend/notifiedReview.builder.js';

describe('collectReviewNotifications', () => {
  it('only records the first snapshot', () => {
    const collected = collectReviewNotifications(
      EMPTY_NOTIFICATION_MEMORY,
      [new NotifiedReviewBuilder().running().build()],
      [new NotifiedReviewBuilder().completedAt('2026-12-02T09:00:00.000Z').build()],
    );

    expect(collected.notifications).toEqual([]);
    expect(collected.memory.initialized).toBe(true);
    expect(collected.memory.seenRecentKeys).toEqual([
      'gitlab-acme/api-42::2026-12-02T09:00:00.000Z::review',
    ]);
  });

  it('notifies a review or follow-up turning running, once', () => {
    const queued = new NotifiedReviewBuilder().build();
    const followup = new NotifiedReviewBuilder().withIdentifier('gitlab-acme/api-43').followup();
    const first = collectReviewNotifications(
      EMPTY_NOTIFICATION_MEMORY,
      [queued, followup.build()],
      [],
    );

    const second = collectReviewNotifications(
      first.memory,
      [new NotifiedReviewBuilder().running().build(), followup.running().build()],
      [],
    );
    const third = collectReviewNotifications(
      second.memory,
      [new NotifiedReviewBuilder().running().build()],
      [],
    );

    expect(second.notifications.map((notification) => notification.kind)).toEqual([
      'reviewStarted',
      'followupStarted',
    ]);
    expect(third.notifications).toEqual([]);
  });

  it('notifies each new recent review as completed, follow-up completed or failed', () => {
    const first = collectReviewNotifications(EMPTY_NOTIFICATION_MEMORY, [], []);

    const second = collectReviewNotifications(
      first.memory,
      [],
      [
        new NotifiedReviewBuilder().completedAt('t1').build(),
        new NotifiedReviewBuilder().followup().completedAt('t2').build(),
        new NotifiedReviewBuilder().failed().build(),
      ],
    );
    const third = collectReviewNotifications(
      second.memory,
      [],
      [new NotifiedReviewBuilder().completedAt('t1').build()],
    );

    expect(second.notifications.map((notification) => notification.kind)).toEqual([
      'reviewCompleted',
      'followupCompleted',
      'reviewFailed',
    ]);
    expect(third.notifications).toEqual([]);
  });

  it('ignores active reviews without identifier', () => {
    const first = collectReviewNotifications(EMPTY_NOTIFICATION_MEMORY, [], []);

    const second = collectReviewNotifications(
      first.memory,
      [new NotifiedReviewBuilder().withIdentifier('').running().build()],
      [],
    );

    expect(second.notifications).toEqual([]);
  });
});

describe('sizeCategory', () => {
  it('sizes by lines changed, then by files changed', () => {
    expect(sizeCategory(null)).toBe('small');
    expect(sizeCategory({ additions: 30, deletions: 19, filesChanged: 40 })).toBe('small');
    expect(sizeCategory({ additions: 200, deletions: 99, filesChanged: 1 })).toBe('medium');
    expect(sizeCategory({ additions: 200, deletions: 100, filesChanged: 1 })).toBe('big');
    expect(sizeCategory({ additions: null, deletions: 5, filesChanged: 3 })).toBe('small');
    expect(sizeCategory({ additions: null, deletions: null, filesChanged: 10 })).toBe('medium');
    expect(sizeCategory({ additions: null, deletions: null, filesChanged: 11 })).toBe('big');
    expect(sizeCategory({ additions: null, deletions: null, filesChanged: null })).toBe('small');
  });
});
