import { describe, expect, it } from 'vitest';

import { parseProjectConfig } from '@/config/projectConfig.js';
import { CheckAiEngineHealthUseCase } from '@/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.js';
import { UNSUPPORTED_AI_PROVIDER_ERROR } from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';
import { ProjectConfigBuilder } from '@/tests/builders/projectConfig.builder.js';
import { StubAiEngineHealthGateway } from '@/tests/stubs/aiEngineHealth.stub.js';
import { StubProjectConfigGateway } from '@/tests/stubs/projectConfigGateway.stub.js';

describe('CheckAiEngineHealthUseCase', () => {
  it('resolves provider from project config when projectPath is supplied', async () => {
    const healthGateway = new StubAiEngineHealthGateway();
    healthGateway.setProbeResult('ollama', {
      available: true,
      detail: 'http://127.0.0.1:11434',
      remediation: null,
    });
    const projectConfigGateway = new StubProjectConfigGateway();
    projectConfigGateway.set(
      '/repos/local-ai',
      parseProjectConfig(
        new ProjectConfigBuilder().withProvider('ollama').withModel('qwen2.5-coder:32b').build(),
      ),
    );

    const useCase = new CheckAiEngineHealthUseCase({ healthGateway, projectConfigGateway });
    const result = await useCase.execute({ projectPath: '/repos/local-ai' });

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.health.provider).toBe('ollama');
      expect(result.health.statusLabel).toBe('Connecté · Local (Ollama)');
      expect(result.health.engineLabel).toBe('Local (Ollama) / qwen2.5-coder:32b');
    }
  });

  it('rejects unsupported explicit provider with French error', async () => {
    const useCase = new CheckAiEngineHealthUseCase({
      healthGateway: new StubAiEngineHealthGateway(),
      projectConfigGateway: new StubProjectConfigGateway(),
    });

    const result = await useCase.execute({ provider: 'unknown-vendor' });
    expect(result).toEqual({ status: 'invalid', reason: UNSUPPORTED_AI_PROVIDER_ERROR });
  });
});
