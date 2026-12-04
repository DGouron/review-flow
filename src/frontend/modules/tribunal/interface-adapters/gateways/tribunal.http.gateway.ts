import { z } from 'zod';

import type { TribunalGateway } from '@/frontend/modules/tribunal/entities/tribunal.gateway.js';
import {
  HEARING_EVENT_TAGS,
  HEARING_PHASES,
  TRIBUNAL_ROLE_STATUSES,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type {
  TribunalHearing,
  TribunalOverview,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const platformSchema = z.enum(['gitlab', 'github']);

const personaSchema = z.object({
  role: z.string(),
  displayName: z.string(),
  portraitPreset: z.string(),
  accentColor: z.string(),
  titleFr: z.string(),
  voiceTaglineFr: z.string(),
  badgeFr: z.string(),
  badgeEn: z.string(),
  toolPermissions: z.string(),
});

const roleSnapshotSchema = z.object({
  role: z.string(),
  persona: personaSchema,
  status: z.enum(TRIBUNAL_ROLE_STATUSES),
  providerLabel: z.string(),
  modelLabel: z.string(),
  durationMs: z.number().nullable(),
  totalTokens: z.number(),
  costUsd: z.number(),
});

const hearingEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  phase: z.enum(HEARING_PHASES),
  sender: z.string(),
  recipients: z.array(z.string()),
  tag: z.enum(HEARING_EVENT_TAGS),
  text: z.string(),
});

const hearingSchema = z.object({
  jobId: z.string(),
  mrNumber: z.number(),
  platform: platformSchema,
  projectPath: z.string(),
  title: z.string(),
  sourceBranch: z.string().nullable(),
  targetBranch: z.string().nullable(),
  isLive: z.boolean(),
  activePhase: z.enum(HEARING_PHASES),
  providerLabel: z.string(),
  startedAt: z.string(),
  roles: z.array(roleSnapshotSchema),
  events: z.array(hearingEventSchema),
});

const overviewSchema = z.object({
  reviewMode: z.enum(['single', 'orchestrated']),
  hasActiveOrchestratedReview: z.boolean(),
  defaultJobId: z.string().nullable(),
  hearings: z.array(
    z.object({
      jobId: z.string(),
      mrNumber: z.number(),
      platform: platformSchema,
      title: z.string(),
      isLive: z.boolean(),
    }),
  ),
});

function toHearing(payload: z.infer<typeof hearingSchema>): TribunalHearing {
  const { mrNumber, roles, ...hearing } = payload;
  return {
    ...hearing,
    mergeRequestNumber: mrNumber,
    roles: roles.map(({ durationMs, ...role }) => ({ ...role, durationMilliseconds: durationMs })),
  };
}

function toOverview(payload: z.infer<typeof overviewSchema>): TribunalOverview {
  return {
    ...payload,
    hearings: payload.hearings.map(({ mrNumber, ...summary }) => ({
      ...summary,
      mergeRequestNumber: mrNumber,
    })),
  };
}

/** `GET /api/tribunal?path=…` and `GET /api/tribunal/:jobId` (legacy `tribunalPolling.js`). */
export class TribunalHttpGateway implements TribunalGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchOverview(projectPath: string): Promise<TribunalOverview> {
    const response = await this.httpClient.get(
      `/api/tribunal?path=${encodeURIComponent(projectPath)}`,
    );
    if (!response.ok) throw new Error(`Tribunal overview request failed: ${response.status}`);
    return toOverview(overviewSchema.parse(response.body));
  }

  async fetchHearing(jobId: string): Promise<TribunalHearing> {
    const response = await this.httpClient.get(`/api/tribunal/${encodeURIComponent(jobId)}`);
    if (!response.ok) throw new Error(`Tribunal hearing request failed: ${response.status}`);
    return toHearing(hearingSchema.parse(response.body));
  }
}
