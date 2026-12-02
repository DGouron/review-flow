import type { ReviewJob, ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';

export type ServerActivity = {
  readonly version: ServerVersion;
  readonly jobs: ReviewJobsSnapshot;
};

export type ReviewProgress = {
  readonly jobId: unknown;
  readonly progress: unknown;
};

/** Legacy `handleProgressUpdate`: `null` when no active review carries that id (nothing to refresh). */
export function applyReviewProgress(
  jobs: ReviewJobsSnapshot,
  update: ReviewProgress,
): ReviewJobsSnapshot | null {
  const index = jobs.activeReviews.findIndex((review) => review.id === update.jobId);
  if (index === -1) return null;
  const activeReviews: ReviewJob[] = [...jobs.activeReviews];
  activeReviews[index] = { ...activeReviews[index], progress: update.progress };
  return { ...jobs, activeReviews };
}
