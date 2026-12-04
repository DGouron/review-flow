import type {
  NotifiedReviewsSnapshot,
  ReviewActivityGateway,
} from '@/frontend/modules/notifications/entities/reviewNotification.gateway.js';
import type {
  NotifiedReview,
  ReviewSize,
} from '@/frontend/modules/notifications/entities/reviewNotification.js';
import type { ReviewJob, ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';

function nonEmptyText(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function actorName(actor: unknown): string | null {
  if (typeof actor !== 'object' || actor === null) return null;
  const displayName = 'displayName' in actor ? nonEmptyText(actor.displayName) : null;
  const username = 'username' in actor ? nonEmptyText(actor.username) : null;
  return displayName ?? username;
}

function sizeOf(metrics: unknown): ReviewSize | null {
  if (typeof metrics !== 'object' || metrics === null) return null;
  return {
    additions: 'additions' in metrics ? finiteOrNull(metrics.additions) : null,
    deletions: 'deletions' in metrics ? finiteOrNull(metrics.deletions) : null,
    filesChanged: 'filesChanged' in metrics ? finiteOrNull(metrics.filesChanged) : null,
  };
}

function identifierOf(job: ReviewJob): string {
  const mrNumber = finiteOrNull(job.mrNumber);
  return (
    nonEmptyText(job.id) ??
    nonEmptyText(job.filename) ??
    (mrNumber === null ? '' : String(mrNumber))
  );
}

function toNotifiedReview(job: ReviewJob): NotifiedReview {
  const project = nonEmptyText(job.project);
  return {
    identifier: identifierOf(job),
    status: textOrNull(job.status) ?? '',
    jobType: textOrNull(job.jobType),
    typeMarker: textOrNull(job.type) ?? textOrNull(job.jobType) ?? '',
    timeMarker:
      textOrNull(job.completedAt) ?? textOrNull(job.date) ?? textOrNull(job.timestamp) ?? '',
    mrNumber: typeof job.mrNumber === 'number' ? job.mrNumber : null,
    mrUrl: nonEmptyText(job.mrUrl),
    authorName: actorName(job.author) ?? actorName(job.assignedBy),
    title: textOrNull(job.title)?.trim() ?? '',
    projectShortName: project === null ? null : project.split('/').pop() || null,
    size: sizeOf(job.sizeMetrics),
    platform: textOrNull(job.id)?.startsWith('github') ? 'github' : 'gitlab',
  };
}

/** Reads the review snapshots of the shell feed (status poll, realtime `init` / `state` / `progress`). */
export class ReviewActivityRealtimeGateway implements ReviewActivityGateway {
  constructor(private readonly reviewJobs: ReviewJobsFeed) {}

  onSnapshot(listener: (snapshot: NotifiedReviewsSnapshot) => void): () => void {
    return this.reviewJobs.subscribe((jobs) =>
      listener({
        activeReviews: jobs.activeReviews.map(toNotifiedReview),
        recentReviews: jobs.recentReviews.map(toNotifiedReview),
      }),
    );
  }
}
