import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';

export type NotificationTone = 'info' | 'success' | 'error';

export type NotificationAction = {
  readonly label: string;
  readonly run: () => void;
};

export type NotifyOptions = {
  readonly durationMilliseconds?: number;
  readonly action?: NotificationAction;
};

/** Shell port: the toast region (legacy `showToast`). The message is already translated. */
export interface Notifier {
  notify(message: string, tone: NotificationTone, options?: NotifyOptions): void;
}

export type SessionActionType =
  | 'followup'
  | 'open'
  | 'approve'
  | 'cancelReview'
  | 'syncThreads'
  | 'park'
  | 'other';

export type PriorityItems = {
  readonly nowLaneItemId: string | null;
  readonly pendingFixIds: readonly string[];
};

/** Shell port: the footer session metrics (legacy `trackUsefulAction`, `updatePriorityItemTracking`). */
export interface SessionActivity {
  trackAction(actionType: SessionActionType): void;
  trackPriorityItems(items: PriorityItems): void;
}

export type LoadingSource = 'status' | 'reviewFiles' | 'stats' | 'mrTracking';

/** Shell port: the data loading indicator (legacy `setLoadingFlag`). Each `start` needs its `finish`. */
export interface LoadingTracker {
  start(source: LoadingSource): void;
  finish(source: LoadingSource): void;
}

/** A review job as the server sends it (`/api/status` jobs, realtime `init` / `state`); views validate it. */
export type ReviewJob = Readonly<Record<string, unknown>>;

export type ReviewJobsSnapshot = {
  readonly activeReviews: readonly ReviewJob[];
  readonly recentReviews: readonly ReviewJob[];
};

/**
 * Shell port: the active and recent reviews, from the 5 s status poll and the realtime
 * `init` / `state` / `progress` messages. Emits on every refresh, like the legacy `updateUI()`.
 */
export type ReviewJobsFeed = ReadableValue<ReviewJobsSnapshot>;
