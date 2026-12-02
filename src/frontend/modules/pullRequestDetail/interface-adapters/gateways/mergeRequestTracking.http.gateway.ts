import { z } from 'zod';

import type {
  DiffStats,
  SheetReviewEvent,
  SheetType,
  TrackedMergeRequestSheet,
} from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type {
  MergeRequestAction,
  MergeRequestTrackingGateway,
  TrackingActionOutcome,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import {
  latestReviewOutcome,
  outcomeOfReviewEvent,
} from '@/frontend/shared/quality/reviewOutcome.js';

type PayloadRecord = Readonly<Record<string, unknown>>;

function isRecord(value: unknown): value is PayloadRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordsOf(value: unknown): readonly PayloadRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function filledTextOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function numberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function assigneeOf(value: unknown): string | null {
  if (!isRecord(value)) return null;
  return filledTextOrNull(value.displayName) ?? filledTextOrNull(value.username);
}

function diffStatsOf(value: unknown): DiffStats | null {
  if (!isRecord(value)) return null;
  return {
    commitsCount: numberOrZero(value.commitsCount),
    additions: numberOrZero(value.additions),
    deletions: numberOrZero(value.deletions),
  };
}

function reviewEventOf(record: PayloadRecord): SheetReviewEvent {
  return {
    type: record.type === 'review' ? 'review' : 'followup',
    timestamp: textOrNull(record.timestamp),
    blocking: numberOrZero(record.blocking),
    outcome: outcomeOfReviewEvent(record),
    diffStats: diffStatsOf(record.diffStats),
  };
}

function sheetOf(record: PayloadRecord, sheetType: SheetType): TrackedMergeRequestSheet {
  const duration = record.totalDurationMs;
  return {
    id: record.id === null || record.id === undefined ? '' : String(record.id),
    sheetType,
    mrNumber: typeof record.mrNumber === 'number' ? record.mrNumber : null,
    platform: textOrNull(record.platform),
    title: record.title === null || record.title === undefined ? '' : String(record.title),
    url: textOrNull(record.url),
    project: textOrNull(record.project),
    assignee: assigneeOf(record.assignment),
    openThreads: numberOrZero(record.openThreads),
    totalDurationMilliseconds: typeof duration === 'number' && duration > 0 ? duration : null,
    totalBlocking: numberOrZero(record.totalBlocking),
    totalWarnings: numberOrZero(record.totalWarnings),
    sourceBranch: textOrNull(record.sourceBranch) ?? '',
    targetBranch: textOrNull(record.targetBranch) ?? '',
    createdAt: filledTextOrNull(record.createdAt),
    lastReviewAt: filledTextOrNull(record.lastReviewAt),
    latestOutcome: latestReviewOutcome(record.reviews),
    reviews: recordsOf(record.reviews).map(reviewEventOf),
  };
}

const totalsShape = {
  durationMinutes: z.number().nullable(),
  cacheReadTokens: z.number(),
  costUsd: z.string(),
};

const tokenUsageSchema = z.object({
  isEmpty: z.boolean(),
  showsRoles: z.boolean(),
  sessions: z.array(
    z.object({
      ...totalsShape,
      jobType: z.enum(['review', 'followup']),
      role: z.string().nullable(),
      model: z.string(),
    }),
  ),
  total: z.object(totalsShape),
  cacheReadSharePercent: z.number().nullable(),
  costVsProjectMedian: z.number().nullable(),
});

function actionOutcomeOf(body: unknown): TrackingActionOutcome {
  if (!isRecord(body)) return { outcome: 'unreachable' };
  if (body.success === true) return { outcome: 'done' };
  return { outcome: 'refused', error: textOrNull(body.error) };
}

/** `/api/mr-tracking` read for the sheet, the merge request token usage, and two tracking actions. */
export class MergeRequestTrackingHttpGateway implements MergeRequestTrackingGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchTrackedMergeRequests(
    projectPath: string,
  ): Promise<readonly TrackedMergeRequestSheet[] | null> {
    try {
      const response = await this.httpClient.get(
        `/api/mr-tracking?path=${encodeURIComponent(projectPath)}`,
      );
      const body = response.body;
      if (!isRecord(body) || !body.success) return null;
      return [
        ...recordsOf(body.pendingFix).map((record) => sheetOf(record, 'pending-fix')),
        ...recordsOf(body.pendingApproval).map((record) => sheetOf(record, 'pending-approval')),
        ...recordsOf(body.parked).map((record) => sheetOf(record, 'parked')),
      ];
    } catch {
      return null;
    }
  }

  async fetchTokenUsage(
    project: string | null,
    mrNumber: number | null,
  ): Promise<MergeRequestTokenUsage> {
    const query = new URLSearchParams({ project: String(project), mrNumber: String(mrNumber) });
    const response = await this.httpClient.get(
      `/api/token-usage/merge-request?${query.toString()}`,
    );
    if (!response.ok) {
      throw new Error(`Merge request token usage request failed: ${response.status}`);
    }
    return tokenUsageSchema.parse(response.body);
  }

  async setAutoFollowup(
    action: MergeRequestAction,
    enabled: boolean,
  ): Promise<TrackingActionOutcome> {
    return this.post('/api/mr-tracking/auto-followup', {
      mrId: action.mrId,
      projectPath: action.projectPath,
      enabled,
    });
  }

  async approve(action: MergeRequestAction): Promise<TrackingActionOutcome> {
    return this.post('/api/mr-tracking/approve', {
      mrId: action.mrId,
      projectPath: action.projectPath,
    });
  }

  private async post(path: string, body: unknown): Promise<TrackingActionOutcome> {
    try {
      const response = await this.httpClient.send('POST', path, body);
      return actionOutcomeOf(response.body);
    } catch {
      return { outcome: 'unreachable' };
    }
  }
}
