import { z } from 'zod';

import type { ServerActivityGateway } from '@/frontend/modules/serverActivity/entities/serverActivity.gateway.js';
import type { ServerActivity } from '@/frontend/modules/serverActivity/entities/serverActivity.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { ReviewJob } from '@/frontend/shared/shell/activityPorts.js';

const statusBodySchema = z.record(z.string(), z.unknown());

function isRecord(value: unknown): value is ReviewJob {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Review jobs as the server sends them; anything but an array of objects is no job. */
export function readReviewJobs(value: unknown): readonly ReviewJob[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function textOr<Fallback>(value: unknown, fallback: Fallback): string | Fallback {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/** Legacy `fetchStatus`: any JSON object is a reachable server, missing fields fall back like `|| default`. */
export class ServerActivityHttpGateway implements ServerActivityGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchActivity(): Promise<ServerActivity> {
    const response = await this.httpClient.get('/api/status');
    const body = statusBodySchema.parse(response.body);
    const jobs = isRecord(body.jobs) ? body.jobs : {};
    return {
      version: {
        current: textOr(body.version, '?'),
        latest: textOr(body.latestVersion, null),
        updateAvailable: Boolean(body.updateAvailable),
      },
      jobs: {
        activeReviews: readReviewJobs(jobs.active),
        recentReviews: readReviewJobs(jobs.recent),
      },
    };
  }
}
