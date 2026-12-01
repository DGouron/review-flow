import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { aiEngineStatusRoutes } from '@/modules/cli-configuration/interface-adapters/controllers/http/aiEngineStatus.routes.js';
import { CheckAiEngineHealthUseCase } from '@/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.js';
import { StubAiEngineHealthGateway } from '@/tests/stubs/aiEngineHealth.stub.js';
import { StubProjectConfigGateway } from '@/tests/stubs/projectConfigGateway.stub.js';

describe('aiEngineStatusRoutes', () => {
  it('returns 200 health status for valid provider and 400 for unsupported provider', async () => {
    const healthGateway = new StubAiEngineHealthGateway();
    healthGateway.setProbeResult('openai', {
      available: false,
      detail: 'OPENAI_API_KEY absente',
      remediation: 'export OPENAI_API_KEY=sk-...',
    });

    const app = Fastify();
    await app.register(aiEngineStatusRoutes, {
      checkAiEngineHealth: new CheckAiEngineHealthUseCase({
        healthGateway,
        projectConfigGateway: new StubProjectConfigGateway(),
      }),
    });

    const okRes = await app.inject({ method: 'GET', url: '/api/ai-engine/status?provider=openai' });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().statusLabel).toBe('Moteur IA indisponible pour OpenAI');

    const badRes = await app.inject({ method: 'GET', url: '/api/ai-engine/status?provider=bad' });
    expect(badRes.statusCode).toBe(400);
    expect(badRes.json().error).toBe('Fournisseur IA non supporté');
  });
});
