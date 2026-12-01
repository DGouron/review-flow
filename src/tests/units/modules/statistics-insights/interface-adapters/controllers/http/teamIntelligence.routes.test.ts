import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { teamIntelligenceRoutes } from '@/modules/statistics-insights/interface-adapters/controllers/http/teamIntelligence.routes.js';
import { ApplyPreventiveActionUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.js';
import { GetTeamIntelligenceUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.js';
import { ToggleCoReviewerPairingUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { StubPreventiveActionFileGateway } from '@/tests/stubs/preventiveActionFile.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';
import { InMemoryStatsGateway } from '@/tests/stubs/stats.stub.js';
import { InMemoryTeamIntelligenceStateGateway } from '@/tests/stubs/teamIntelligenceState.stub.js';

describe('teamIntelligenceRoutes', () => {
  async function createApp() {
    const stateGateway = new InMemoryTeamIntelligenceStateGateway();
    const fileGateway = new StubPreventiveActionFileGateway();
    const app = Fastify();
    await app.register(teamIntelligenceRoutes, {
      getTeamIntelligence: new GetTeamIntelligenceUseCase({
        statsGateway: new InMemoryStatsGateway(),
        trackingGateway: new InMemoryReviewRequestTrackingGateway(),
        stateGateway,
        getReviewSla: () => ({ targetHours: 24, warningPercent: 75 }),
        getMaxDiffLines: () => 1000,
      }),
      toggleCoReviewerPairing: new ToggleCoReviewerPairingUseCase({ stateGateway }),
      applyPreventiveAction: new ApplyPreventiveActionUseCase({
        stateGateway,
        preventiveActionFileGateway: fileGateway,
        updateProjectMaxDiffLines: (_path, lines) => ({ ok: true, maxDiffLines: lines }),
      }),
      logger: createStubLogger(),
    });
    return { app, fileGateway };
  }

  it('rejects invalid or relative project paths with 400', async () => {
    const { app } = await createApp();
    const response = await app.inject({ method: 'GET', url: '/api/team-intelligence?path=../bad' });
    expect(response.statusCode).toBe(400);
  });

  it('serves GET /api/team-intelligence, PUT /pairings, and POST /actions/apply', async () => {
    const { app, fileGateway } = await createApp();

    const getRes = await app.inject({
      method: 'GET',
      url: '/api/team-intelligence?path=/repos/acme',
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().projectPath).toBe('/repos/acme');

    const pairRes = await app.inject({
      method: 'PUT',
      url: '/api/team-intelligence/pairings',
      payload: { path: '/repos/acme', scope: 'checkout', coReviewer: 'hugo' },
    });
    expect(pairRes.statusCode).toBe(200);
    expect(pairRes.json().pairings).toEqual({ checkout: 'hugo' });

    const applyRes = await app.inject({
      method: 'POST',
      url: '/api/team-intelligence/actions/apply',
      payload: {
        path: '/repos/acme',
        patternId: 'security',
        actionType: 'snippet',
        targetRelativePath: '.claude/rules/security.md',
        content: '# Security\n',
      },
    });
    expect(applyRes.statusCode).toBe(200);
    expect(fileGateway.writes).toHaveLength(1);
  });
});
