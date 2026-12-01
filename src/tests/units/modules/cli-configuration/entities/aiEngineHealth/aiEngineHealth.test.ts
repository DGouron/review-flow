import { describe, expect, it } from 'vitest';

import { buildAiEngineHealthStatus } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.js';

describe('buildAiEngineHealthStatus', () => {
  it('formats Connecté · <Provider> when available', () => {
    const status = buildAiEngineHealthStatus('gemini', 'gemini-2.5-pro', {
      available: true,
      detail: 'GEMINI_API_KEY configurée',
      remediation: null,
    });

    expect(status.statusLabel).toBe('Connecté · Google Gemini');
    expect(status.engineLabel).toBe('Google Gemini / gemini-2.5-pro');
  });

  it('formats Moteur IA indisponible pour <Provider> when unavailable', () => {
    const status = buildAiEngineHealthStatus('openai', 'gpt-5', {
      available: false,
      detail: 'Variable OPENAI_API_KEY absente',
      remediation: 'export OPENAI_API_KEY=sk-...',
    });

    expect(status.statusLabel).toBe('Moteur IA indisponible pour OpenAI');
    expect(status.available).toBe(false);
    expect(status.remediation).toBe('export OPENAI_API_KEY=sk-...');
  });
});
