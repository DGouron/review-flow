import {
  formatActiveEngineLabel,
  isModelValidForProvider,
  parseAiProvider,
  providerDescriptor,
} from '@/frontend/shared/aiProviderCatalog.js';

describe('aiProviderCatalog', () => {
  it('formats the active engine like the legacy footer', () => {
    expect(formatActiveEngineLabel('openai', 'gpt-5-mini')).toBe('OpenAI / gpt-5-mini');
    expect(formatActiveEngineLabel('ollama', '  ')).toBe('Local (Ollama) / qwen2.5-coder:32b');
    expect(formatActiveEngineLabel('unknown', null)).toBe('Anthropic / sonnet-4');
  });

  it('knows the providers and their accepted models', () => {
    expect(parseAiProvider('gemini')).toBe('gemini');
    expect(parseAiProvider(null)).toBeNull();
    expect(providerDescriptor('anthropic')?.models).toContain('opus-4');
    expect(isModelValidForProvider('anthropic', ' opus ')).toBe(true);
    expect(isModelValidForProvider('anthropic', 'gpt-5')).toBe(false);
    expect(isModelValidForProvider('unknown', 'gpt-5')).toBe(false);
    expect(isModelValidForProvider('openai', null)).toBe(false);
  });
});
