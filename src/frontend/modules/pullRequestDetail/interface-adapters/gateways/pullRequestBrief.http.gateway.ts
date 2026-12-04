import { z } from 'zod';

import type { BriefOutcome } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import { BRIEF_TIMEOUT_MILLISECONDS } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type {
  BriefRequest,
  PullRequestBriefGateway,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';

const filledText = z.string().refine((text) => text.trim().length > 0);
const count = z.number().min(0);

const briefSchema = z.object({
  what: filledText,
  problem: filledText,
  risks: z.array(z.string()),
  toCheck: z.array(z.string()),
  size: z.object({ additions: count, deletions: count, changedFiles: count }),
  areas: z.unknown().optional(),
});

const areasSchema = z.array(z.string());

function detailOf(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('error' in body)) return null;
  return typeof body.error === 'string' ? body.error : null;
}

/** Legacy `readBriefResponse`. */
function briefOutcomeOf(status: number, body: unknown): BriefOutcome {
  const detail = detailOf(body);
  if (status === 200) {
    const parsed = briefSchema.safeParse(body);
    if (!parsed.success) return { status: 'error', error: 'malformed', detail: null };
    const { areas, ...brief } = parsed.data;
    const parsedAreas = areasSchema.safeParse(areas);
    return {
      status: 'ready',
      brief: { ...brief, areas: parsedAreas.success ? parsedAreas.data : [] },
    };
  }
  if (status === 404) return { status: 'error', error: 'notTracked', detail };
  if (status === 502) return { status: 'error', error: 'failed', detail };
  return { status: 'error', error: 'unexpected', detail };
}

/** `POST /api/mr-tracking/brief`, given up after 75 s like legacy `requestBrief`. */
export class PullRequestBriefHttpGateway implements PullRequestBriefGateway {
  constructor(
    private readonly httpClient: HttpClient,
    private readonly scheduler: Scheduler,
  ) {}

  async requestBrief(request: BriefRequest): Promise<BriefOutcome> {
    let cancelTimeout: Cancel = () => {};
    const timeout = new Promise<BriefOutcome>((resolve) => {
      cancelTimeout = this.scheduler.after(BRIEF_TIMEOUT_MILLISECONDS, () =>
        resolve({ status: 'error', error: 'timeout', detail: null }),
      );
    });
    try {
      return await Promise.race([this.post(request), timeout]);
    } finally {
      cancelTimeout();
    }
  }

  private async post(request: BriefRequest): Promise<BriefOutcome> {
    try {
      const response = await this.httpClient.send('POST', '/api/mr-tracking/brief', {
        projectPath: request.projectPath,
        mrNumber: request.mrNumber,
        refresh: request.refresh,
      });
      return briefOutcomeOf(response.status, response.body);
    } catch {
      return { status: 'error', error: 'network', detail: null };
    }
  }
}
