import { z } from 'zod';

import type { VersionUpdateGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type {
  RefusalMotive,
  UpdateRequestOutcome,
} from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';

const jsonObjectSchema = z.record(z.string(), z.unknown());

const refusalMotiveSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('reviews-in-progress'), count: z.number() }),
  z.object({ kind: z.literal('wrong-branch') }),
  z.object({ kind: z.literal('dirty-checkout') }),
  z.object({ kind: z.literal('missing-tool'), tool: z.string() }),
  z.object({ kind: z.literal('fetch-failed'), detail: z.string() }),
  z.object({ kind: z.literal('rebuild-failed') }),
  z.object({ kind: z.literal('latest-version-unavailable') }),
  z.object({ kind: z.literal('version-not-on-registry'), version: z.string() }),
  z.object({
    kind: z.literal('install-not-applied'),
    expectedVersion: z.string(),
    installedVersion: z.string().nullable(),
  }),
]);

function textOr<Fallback>(value: unknown, fallback: Fallback): string | Fallback {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function parseMotive(value: unknown): RefusalMotive {
  const parsed = refusalMotiveSchema.safeParse(value);
  return parsed.success ? parsed.data : { kind: 'unknown' };
}

/** `/api/version/update` answers 403 with `permission-denied`: the body is read whatever the status. */
export class VersionUpdateHttpGateway implements VersionUpdateGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async checkForUpdates(): Promise<ServerVersion> {
    const response = await this.httpClient.get('/api/version/check');
    const body = jsonObjectSchema.parse(response.body);
    return {
      current: textOr(body.currentVersion, '?'),
      latest: textOr(body.latestVersion, null),
      updateAvailable: Boolean(body.updateAvailable),
    };
  }

  async requestUpdate(): Promise<UpdateRequestOutcome> {
    const response = await this.httpClient.send('POST', '/api/version/update', null);
    const body = jsonObjectSchema.parse(response.body);
    if (body.status === 'started') return { kind: 'started' };
    if (body.status === 'permission-denied') {
      return { kind: 'permission-denied', command: String(body.command ?? '') };
    }
    if (body.status === 'refused') return { kind: 'refused', motive: parseMotive(body.motive) };
    return { kind: 'failed', error: textOr(body.error, null) };
  }

  async isServerUp(): Promise<boolean> {
    return (await this.httpClient.get('/health')).ok;
  }
}
