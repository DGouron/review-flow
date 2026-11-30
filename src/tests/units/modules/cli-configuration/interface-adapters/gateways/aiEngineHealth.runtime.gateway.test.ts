import { describe, expect, it } from 'vitest';

import { RuntimeAiEngineHealthGateway } from '@/modules/cli-configuration/interface-adapters/gateways/aiEngineHealth.runtime.gateway.js';

describe('RuntimeAiEngineHealthGateway', () => {
  it('probes anthropic via CLI command', async () => {
    const okGateway = new RuntimeAiEngineHealthGateway({
      runCommand: async () => ({ stdout: '2.1.0\n' }),
    });
    expect(await okGateway.probe('anthropic')).toEqual({
      available: true,
      detail: '2.1.0',
      remediation: null,
    });

    const failGateway = new RuntimeAiEngineHealthGateway({
      runCommand: async () => {
        throw new Error('not found');
      },
    });
    expect((await failGateway.probe('anthropic')).available).toBe(false);
  });

  it('probes openai and gemini via environment variables', async () => {
    const gateway = new RuntimeAiEngineHealthGateway({
      env: { OPENAI_API_KEY: 'sk-test', GEMINI_API_KEY: '' },
    });
    expect((await gateway.probe('openai')).available).toBe(true);
    expect((await gateway.probe('gemini')).available).toBe(false);
  });

  it('probes ollama via local HTTP tags endpoint', async () => {
    const okGateway = new RuntimeAiEngineHealthGateway({
      env: { OLLAMA_HOST: 'http://localhost:11434' },
      fetchFn: async () => new Response('{}', { status: 200 }),
    });
    expect((await okGateway.probe('ollama')).available).toBe(true);

    const failGateway = new RuntimeAiEngineHealthGateway({
      fetchFn: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    expect((await failGateway.probe('ollama')).available).toBe(false);
  });
});
