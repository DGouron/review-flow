import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { tribunalRoutes } from '@/modules/tribunal/interface-adapters/controllers/http/tribunal.routes.js';
import {
  TribunalHearingSnapshotBuilder,
  TribunalProjectOverviewBuilder,
} from '@/tests/builders/tribunalHearing.builder.js';

describe('tribunalRoutes', () => {
  it('validates repository path and serves no-store overview and hearing snapshots', async () => {
    const app = Fastify();
    await app.register(tribunalRoutes, {
      listProjectTribunalHearings: {
        execute: async () => new TribunalProjectOverviewBuilder().build(),
      },
      getTribunalHearing: {
        execute: async ({ jobId }) =>
          jobId === 'known' ? new TribunalHearingSnapshotBuilder().withJobId(jobId).build() : null,
      },
      getRepositories: () => [{ localPath: '/repos/acme-app', enabled: true }],
    });

    expect(
      (await app.inject({ method: 'GET', url: '/api/tribunal?path=/unknown' })).statusCode,
    ).toBe(400);

    const okOverview = await app.inject({
      method: 'GET',
      url: `/api/tribunal?path=${encodeURIComponent('/repos/acme-app')}`,
    });
    expect(okOverview.statusCode).toBe(200);
    expect(okOverview.headers['cache-control']).toBe('no-store');

    expect((await app.inject({ method: 'GET', url: '/api/tribunal/missing' })).statusCode).toBe(
      404,
    );
    expect((await app.inject({ method: 'GET', url: '/api/tribunal/known' })).statusCode).toBe(200);
  });
});
