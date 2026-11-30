import { describe, expect, it } from 'vitest';

import {
  AI_PROVIDER_IDS,
  formatActiveEngineLabel,
  inferProviderFromModel,
  INVALID_AI_MODEL_ERROR,
  toLegacyClaudeModel,
  UNSUPPORTED_AI_PROVIDER_ERROR,
  validateProviderAndModel,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

describe('aiProvider catalog & validation', () => {
  it('supports anthropic, openai, gemini, and ollama with dynamic engine labels', () => {
    expect(AI_PROVIDER_IDS).toEqual(['anthropic', 'openai', 'gemini', 'ollama']);
    expect(formatActiveEngineLabel('anthropic', 'sonnet-4')).toBe('Anthropic / sonnet-4');
    expect(formatActiveEngineLabel('openai', 'gpt-5')).toBe('OpenAI / gpt-5');
    expect(formatActiveEngineLabel('gemini', 'gemini-2.5-pro')).toBe(
      'Google Gemini / gemini-2.5-pro',
    );
    expect(formatActiveEngineLabel('ollama', 'qwen2.5-coder:32b')).toBe(
      'Local (Ollama) / qwen2.5-coder:32b',
    );
  });

  it('validates provider/model pairs with exact French error messages', () => {
    expect(validateProviderAndModel('anthropic', 'sonnet')).toEqual({
      ok: true,
      provider: 'anthropic',
      model: 'sonnet',
    });
    expect(validateProviderAndModel('unknown-vendor', 'gpt-5')).toEqual({
      ok: false,
      reason: UNSUPPORTED_AI_PROVIDER_ERROR,
    });
    expect(validateProviderAndModel('openai', 'gemini-2.5-pro')).toEqual({
      ok: false,
      reason: INVALID_AI_MODEL_ERROR,
    });
    expect(validateProviderAndModel('gemini', '')).toEqual({
      ok: false,
      reason: INVALID_AI_MODEL_ERROR,
    });
  });

  it('infers provider from model identifier and maps legacy Claude tiers', () => {
    expect(inferProviderFromModel('claude-sonnet-4')).toBe('anthropic');
    expect(inferProviderFromModel('gpt-5')).toBe('openai');
    expect(inferProviderFromModel('gemini-2.5-pro')).toBe('gemini');
    expect(inferProviderFromModel('qwen2.5-coder:32b')).toBe('ollama');
    expect(toLegacyClaudeModel('opus-4')).toBe('opus');
    expect(toLegacyClaudeModel('haiku-4-5')).toBe('haiku');
    expect(toLegacyClaudeModel('gpt-5')).toBe('sonnet');
  });
});
