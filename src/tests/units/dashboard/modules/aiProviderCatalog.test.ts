import { describe, expect, it } from 'vitest';

import {
  AI_PROVIDER_IDS,
  formatActiveEngineLabel,
  getModelsForProvider,
  getProviderDescriptor,
  isModelValidForProvider,
  isSupportedProvider,
} from '@/dashboard/modules/aiProviderCatalog.js';

describe('aiProviderCatalog dashboard module', () => {
  it('exposes the 4 supported providers and their default models', () => {
    expect(AI_PROVIDER_IDS).toEqual(['anthropic', 'openai', 'gemini', 'ollama']);
    expect(getProviderDescriptor('gemini')?.defaultModel).toBe('gemini-2.5-pro');
    expect(getModelsForProvider('ollama')).toContain('qwen2.5-coder:32b');
    expect(isSupportedProvider('unknown')).toBe(false);
  });

  it('validates provider/model combinations and formats active engine labels', () => {
    expect(isModelValidForProvider('anthropic', 'sonnet')).toBe(true);
    expect(isModelValidForProvider('openai', 'gemini-2.5-pro')).toBe(false);
    expect(formatActiveEngineLabel('gemini', 'gemini-2.5-pro')).toBe(
      'Google Gemini / gemini-2.5-pro',
    );
    expect(formatActiveEngineLabel('ollama', 'qwen2.5-coder:32b')).toBe(
      'Local (Ollama) / qwen2.5-coder:32b',
    );
  });
});
