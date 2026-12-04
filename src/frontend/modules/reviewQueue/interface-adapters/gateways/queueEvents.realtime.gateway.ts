import type {
  AgentStep,
  AgentStepStatus,
  QueueJob,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  ActiveJobsGateway,
  QueueEventsGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import {
  authorOf,
  countOf,
  recordsOf,
  textOf,
  textOrNull,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { ReviewJob, ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';

const STEP_STATUSES: readonly AgentStepStatus[] = ['completed', 'running', 'failed', 'pending'];

function stepStatusOf(value: unknown): AgentStepStatus {
  return STEP_STATUSES.find((status) => status !== 'pending' && status === value) ?? 'pending';
}

function stepsOf(progress: unknown): readonly AgentStep[] {
  if (typeof progress !== 'object' || progress === null || !('agents' in progress)) return [];
  return recordsOf(progress.agents).map((agent) => ({
    label: textOf(agent.displayName ?? agent.name),
    status: stepStatusOf(agent.status),
  }));
}

function queueJobOf(job: ReviewJob): QueueJob {
  return {
    id: textOf(job.id),
    mrNumber: countOf(job.mrNumber),
    project: textOf(job.project),
    platform: textOrNull(job.platform),
    title: textOf(job.title),
    url: textOrNull(job.mrUrl),
    isQueued: job.status === 'queued',
    isRunning: job.status === 'running',
    isFollowup: job.jobType === 'followup',
    startedAt: textOrNull(job.startedAt),
    author: authorOf(job.author),
    steps: stepsOf(job.progress),
  };
}

/** The active reviews of the shell feed (status poll and realtime snapshots). */
export class ActiveJobsRealtimeGateway implements ActiveJobsGateway {
  constructor(private readonly reviewJobs: ReviewJobsFeed) {}

  current(): readonly QueueJob[] {
    return this.reviewJobs.current().activeReviews.map(queueJobOf);
  }

  onChange(listener: () => void): () => void {
    return this.reviewJobs.subscribe(() => listener());
  }
}

export class QueueEventsRealtimeGateway implements QueueEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onServerState(listener: () => void): () => void {
    return this.realtimeClient.subscribe('state', () => listener());
  }

  onPendingReviewsChanged(listener: () => void): () => void {
    return this.realtimeClient.subscribe('pending-changed', () => listener());
  }
}
