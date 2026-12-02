import { z } from 'zod';

import type {
  SheetType,
  TrackedMergeRequestSheet,
} from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type {
  MergeRequestAction,
  MergeRequestTrackingGateway,
  TrackingActionOutcome,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import { parseTrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.schema.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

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

function sheetsOf(records: unknown, sheetType: SheetType): TrackedMergeRequestSheet[] {
  return recordsOf(records).flatMap((record) => {
    const tracked = parseTrackedMergeRequest(record);
    return tracked === null ? [] : [{ ...tracked, sheetType }];
  });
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
        ...sheetsOf(body.pendingFix, 'pending-fix'),
        ...sheetsOf(body.pendingApproval, 'pending-approval'),
        ...sheetsOf(body.parked, 'parked'),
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
