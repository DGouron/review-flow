const MAX_REMEMBERED_RECENT_KEYS = 500;

export type ReviewSize = {
  readonly additions: number | null;
  readonly deletions: number | null;
  readonly filesChanged: number | null;
};

/** The fields of a review job the notifications read (legacy `notifications.js`, `desktopNotifications.js`). */
export type NotifiedReview = {
  /** `id`, else `filename`, else the merge request number; empty when none. */
  readonly identifier: string;
  readonly status: string;
  readonly jobType: string | null;
  /** `type`, else `jobType`. */
  readonly typeMarker: string;
  /** `completedAt`, else `date`, else `timestamp`. */
  readonly timeMarker: string;
  readonly mrNumber: number | null;
  readonly mrUrl: string | null;
  readonly authorName: string | null;
  readonly title: string;
  readonly projectShortName: string | null;
  readonly size: ReviewSize | null;
  readonly platform: 'gitlab' | 'github';
};

export type ReviewNotificationKind =
  | 'reviewStarted'
  | 'followupStarted'
  | 'reviewCompleted'
  | 'followupCompleted'
  | 'reviewFailed';

export type ReviewNotification = {
  readonly kind: ReviewNotificationKind;
  readonly review: NotifiedReview;
};

export type NotificationMemory = {
  readonly initialized: boolean;
  readonly activeStatusById: ReadonlyMap<string, string>;
  readonly seenRecentKeys: readonly string[];
};

export const EMPTY_NOTIFICATION_MEMORY: NotificationMemory = {
  initialized: false,
  activeStatusById: new Map(),
  seenRecentKeys: [],
};

function recentKey(review: NotifiedReview): string {
  return `${review.identifier}::${review.timeMarker}::${review.typeMarker}`;
}

function activeStatuses(activeReviews: readonly NotifiedReview[]): ReadonlyMap<string, string> {
  return new Map(
    activeReviews
      .filter((review) => review.identifier !== '')
      .map((review) => [review.identifier, review.status]),
  );
}

function startedNotifications(
  memory: NotificationMemory,
  activeReviews: readonly NotifiedReview[],
): ReviewNotification[] {
  return activeReviews
    .filter((review) => review.identifier !== '')
    .filter((review) => review.status === 'running')
    .filter((review) => memory.activeStatusById.get(review.identifier) !== 'running')
    .map((review) => ({
      kind: review.jobType === 'followup' ? 'followupStarted' : 'reviewStarted',
      review,
    }));
}

function finishedKind(review: NotifiedReview): ReviewNotificationKind {
  if (review.status === 'failed') return 'reviewFailed';
  return review.typeMarker === 'followup' ? 'followupCompleted' : 'reviewCompleted';
}

/**
 * Legacy `collectReviewNotifications`: the first snapshot only records what it sees; afterwards a
 * review turning `running` is "started" and a recent review never seen before is "completed" or "failed".
 */
export function collectReviewNotifications(
  memory: NotificationMemory,
  activeReviews: readonly NotifiedReview[],
  recentReviews: readonly NotifiedReview[],
): { readonly memory: NotificationMemory; readonly notifications: readonly ReviewNotification[] } {
  const seenKeys = new Set(memory.seenRecentKeys);
  const notifications: ReviewNotification[] = memory.initialized
    ? startedNotifications(memory, activeReviews)
    : [];
  for (const review of recentReviews) {
    const key = recentKey(review);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    if (memory.initialized) notifications.push({ kind: finishedKind(review), review });
  }
  return {
    memory: {
      initialized: true,
      activeStatusById: activeStatuses(activeReviews),
      seenRecentKeys: [...seenKeys].slice(-MAX_REMEMBERED_RECENT_KEYS),
    },
    notifications,
  };
}

export type SizeCategory = 'small' | 'medium' | 'big';

/** Legacy size thresholds: lines changed first, files changed otherwise. */
export function sizeCategory(size: ReviewSize | null): SizeCategory {
  if (!size) return 'small';
  if (size.additions !== null && size.deletions !== null) {
    const total = size.additions + size.deletions;
    return total < 50 ? 'small' : total < 300 ? 'medium' : 'big';
  }
  if (size.filesChanged !== null) {
    return size.filesChanged <= 3 ? 'small' : size.filesChanged <= 10 ? 'medium' : 'big';
  }
  return 'small';
}
