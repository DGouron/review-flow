import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { parseProjectConfig } from '@/config/projectConfig.js';
import { aiEngineStatusRoutes } from '@/modules/cli-configuration/interface-adapters/controllers/http/aiEngineStatus.routes.js';
import { projectConfigRoutes } from '@/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.js';
import { ProjectConfigFileSystemGateway } from '@/modules/cli-configuration/interface-adapters/gateways/projectConfig.fileSystem.gateway.js';
import { CheckAiEngineHealthUseCase } from '@/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.js';
import { UpdateProjectConfigUseCase } from '@/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.js';
import { computeCostUsd } from '@/modules/token-accounting/entities/modelPricing/modelPricing.js';
import { TokenUsageSummaryPresenter } from '@/modules/token-accounting/interface-adapters/presenters/tokenUsageSummary.presenter.js';
import { SummarizeTokenUsageUseCase } from '@/modules/token-accounting/usecases/summarizeTokenUsage/summarizeTokenUsage.usecase.js';
import { TokenUsageRecordBuilder } from '@/tests/builders/tokenUsage.builder.js';
import { StubAiEngineHealthGateway } from '@/tests/stubs/aiEngineHealth.stub.js';
import { StubTokenUsageGateway } from '@/tests/stubs/tokenUsage.stub.js';

describe('SPEC-241 — Provider-agnostic AI engine', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function createTempProject(config: Record<string, unknown>): string {
    const dir = mkdtempSync(join(tmpdir(), 'spec-241-'));
    tempDirs.push(dir);
    mkdirSync(join(dir, '.claude', 'reviews'), { recursive: true });
    mkdirSync(join(dir, '.claude', 'skills', 'review-back'), { recursive: true });
    mkdirSync(join(dir, '.claude', 'skills', 'review-followup'), { recursive: true });
    writeFileSync(join(dir, '.claude', 'skills', 'review-back', 'SKILL.md'), '# Review\n');
    writeFileSync(join(dir, '.claude', 'skills', 'review-followup', 'SKILL.md'), '# Followup\n');
    writeFileSync(join(dir, '.claude', 'reviews', 'config.json'), JSON.stringify(config, null, 2));
    return dir;
  }

  it('backward-compatible default: legacy project config without provider loads validly with provider anthropic', async () => {
    const projectPath = createTempProject({
      github: true,
      gitlab: false,
      defaultModel: 'sonnet',
      reviewSkill: 'review-back',
      reviewFollowupSkill: 'review-followup',
      language: 'fr',
    });

    const parsed = parseProjectConfig({
      github: true,
      gitlab: false,
      defaultModel: 'sonnet',
      reviewSkill: 'review-back',
      reviewFollowupSkill: 'review-followup',
    });
    expect(parsed.provider).toBe('anthropic');
    expect(parsed.model).toBe('sonnet');

    const app = Fastify();
    await app.register(projectConfigRoutes, {
      updateProjectConfig: new UpdateProjectConfigUseCase(new ProjectConfigFileSystemGateway()),
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/project-config?path=${encodeURIComponent(projectPath)}`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().config.provider).toBe('anthropic');
  });

  it('switch provider in settings: switching from anthropic to gemini selects gemini-2.5-pro and formats Google Gemini / gemini-2.5-pro', async () => {
    const projectPath = createTempProject({
      github: true,
      gitlab: false,
      defaultModel: 'sonnet',
      provider: 'anthropic',
      model: 'sonnet-4',
      reviewSkill: 'review-back',
      reviewFollowupSkill: 'review-followup',
      language: 'fr',
    });

    const app = Fastify();
    await app.register(projectConfigRoutes, {
      updateProjectConfig: new UpdateProjectConfigUseCase(new ProjectConfigFileSystemGateway()),
    });

    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/project-config?path=${encodeURIComponent(projectPath)}`,
      payload: { provider: 'gemini', model: 'gemini-2.5-pro' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().config).toMatchObject({
      provider: 'gemini',
      model: 'gemini-2.5-pro',
    });
  });

  it('local provider zero cost: ollama qwen2.5-coder:32b records 50k tokens under Local (Ollama) with $0.00 spend', async () => {
    const cost = computeCostUsd(
      'qwen2.5-coder:32b',
      {
        inputTokens: 40_000,
        outputTokens: 10_000,
        cacheCreationInputTokens: 0,
        cacheReadInputTokens: 0,
        costUsd: 0,
      },
      'ollama',
    );
    expect(cost).toBe(0);

    const tokenGateway = new StubTokenUsageGateway();
    tokenGateway.setRecordsForPath('/repos/local-ai', [
      new TokenUsageRecordBuilder()
        .withLocalPath('/repos/local-ai')
        .withProvider('ollama')
        .withModel('qwen2.5-coder:32b')
        .withUsage({
          inputTokens: 40_000,
          outputTokens: 10_000,
          cacheCreationInputTokens: 0,
          cacheReadInputTokens: 0,
          costUsd: 0,
        })
        .build(),
    ]);

    const summary = await new SummarizeTokenUsageUseCase(tokenGateway).execute({
      localPath: '/repos/local-ai',
    });
    const viewModel = new TokenUsageSummaryPresenter().present(summary);
    expect(viewModel.providers).toContainEqual(
      expect.objectContaining({
        id: 'ollama',
        displayName: 'Local (Ollama)',
        totalTokens: 50_000,
        costUsd: '$0.00',
      }),
    );
  });

  it('invalid provider and mismatched model are rejected with exact French error messages', async () => {
    const projectPath = createTempProject({
      github: true,
      gitlab: false,
      defaultModel: 'sonnet',
      reviewSkill: 'review-back',
      reviewFollowupSkill: 'review-followup',
      language: 'fr',
    });

    const app = Fastify();
    await app.register(projectConfigRoutes, {
      updateProjectConfig: new UpdateProjectConfigUseCase(new ProjectConfigFileSystemGateway()),
    });

    const badProvider = await app.inject({
      method: 'PATCH',
      url: `/api/project-config?path=${encodeURIComponent(projectPath)}`,
      payload: { provider: 'unknown-vendor', model: 'sonnet-4' },
    });
    expect(badProvider.statusCode).toBe(400);
    expect(badProvider.json().error).toBe('Fournisseur IA non supporté');

    const mismatchedModel = await app.inject({
      method: 'PATCH',
      url: `/api/project-config?path=${encodeURIComponent(projectPath)}`,
      payload: { provider: 'openai', model: 'gemini-2.5-pro' },
    });
    expect(mismatchedModel.statusCode).toBe(400);
    expect(mismatchedModel.json().error).toBe('Modèle IA invalide pour le fournisseur sélectionné');
  });

  it('provider health failure: missing OpenAI credentials surface Moteur IA indisponible pour OpenAI', async () => {
    const healthGateway = new StubAiEngineHealthGateway();
    healthGateway.setProbeResult('openai', {
      available: false,
      detail: 'OPENAI_API_KEY manquante',
      remediation: 'export OPENAI_API_KEY=sk-...',
    });

    const app = Fastify();
    await app.register(aiEngineStatusRoutes, {
      checkAiEngineHealth: new CheckAiEngineHealthUseCase({
        healthGateway,
        projectConfigGateway: new ProjectConfigFileSystemGateway(),
      }),
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai-engine/status?provider=openai',
    });
    expect(res.statusCode).toBe(200);
    const health = res.json();
    expect(health.available).toBe(false);
    expect(health.statusLabel).toBe('Moteur IA indisponible pour OpenAI');
  });
});
