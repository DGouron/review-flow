import type {
  ActiveJobsGateway,
  OverviewRefreshGateway,
} from '@/frontend/modules/capacity/entities/capacity.gateway.js';
import type { ActiveJob } from '@/frontend/modules/capacity/entities/headerCapacity.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { ReviewJob, ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';

function textOf(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function toActiveJob(job: ReviewJob): ActiveJob {
  return {
    id: textOf(job.id),
    mrNumber: textOf(job.mrNumber),
    title: textOf(job.title),
    project: textOf(job.project),
    isQueued: job.status === 'queued',
  };
}

/** Reads the active reviews of the shell feed (status poll and realtime snapshots). */
export class ActiveJobsRealtimeGateway implements ActiveJobsGateway {
  constructor(private readonly reviewJobs: ReviewJobsFeed) {}

  current(): readonly ActiveJob[] {
    return this.reviewJobs.current().activeReviews.map(toActiveJob);
  }

  onChange(listener: () => void): () => void {
    return this.reviewJobs.subscribe(() => listener());
  }
}

export class OverviewRefreshRealtimeGateway implements OverviewRefreshGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onServerState(listener: () => void): () => void {
    const stops = [
      this.realtimeClient.subscribe('init', () => listener()),
      this.realtimeClient.subscribe('state', () => listener()),
    ];
    return () => stops.forEach((stop) => stop());
  }
}
