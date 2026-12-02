import type { ReviewTitle } from '@/frontend/modules/worktrees/entities/reviewTitle.js';
import type { ReviewTitlesGateway } from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type { ReviewJob, ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';

function toReviewTitle(job: ReviewJob): ReviewTitle | null {
  const { project, mrNumber, title } = job;
  if (typeof project !== 'string' || typeof mrNumber !== 'number') return null;
  return { projectPath: project, mrNumber, title: typeof title === 'string' ? title : '' };
}

/** The active reviews of the shell feed (status poll and realtime snapshots), read at render time. */
export class ReviewTitlesRealtimeGateway implements ReviewTitlesGateway {
  constructor(private readonly reviewJobs: ReviewJobsFeed) {}

  current(): readonly ReviewTitle[] {
    return this.reviewJobs
      .current()
      .activeReviews.map(toReviewTitle)
      .filter((review) => review !== null);
  }
}
