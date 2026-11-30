import { aiProviderGuard } from '@/modules/shared-kernel/entities/aiProvider/aiProvider.guard.js';
import {
  AI_PROVIDER_IDS,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.schema.js';

export { AI_PROVIDER_IDS, type AiProviderId };

export const DEFAULT_AI_PROVIDER: AiProviderId = 'anthropic';
export const UNSUPPORTED_AI_PROVIDER_ERROR = 'Fournisseur IA non supporté';
export const INVALID_AI_MODEL_ERROR = 'Modèle IA invalide pour le fournisseur sélectionné';

export interface AiProviderDescriptor {
  id: AiProviderId;
  displayName: string;
  defaultModel: string;
  isLocal: boolean;
  models: readonly string[];
  acceptedModels: readonly string[];
}

export const AI_PROVIDER_CATALOG: Record<AiProviderId, AiProviderDescriptor> = {
  anthropic: {
    id: 'anthropic',
    displayName: 'Anthropic',
    defaultModel: 'sonnet-4',
    isLocal: false,
    models: ['sonnet-4', 'opus-4', 'haiku-4-5'],
    acceptedModels: ['sonnet-4', 'opus-4', 'haiku-4-5', 'sonnet', 'opus', 'haiku'],
  },
  openai: {
    id: 'openai',
    displayName: 'OpenAI',
    defaultModel: 'gpt-5',
    isLocal: false,
    models: ['gpt-5', 'gpt-5-mini', 'o3'],
    acceptedModels: ['gpt-5', 'gpt-5-mini', 'o3'],
  },
  gemini: {
    id: 'gemini',
    displayName: 'Google Gemini',
    defaultModel: 'gemini-2.5-pro',
    isLocal: false,
    models: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    acceptedModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
  },
  ollama: {
    id: 'ollama',
    displayName: 'Local (Ollama)',
    defaultModel: 'qwen2.5-coder:32b',
    isLocal: true,
    models: ['qwen2.5-coder:32b', 'deepseek-coder-v2:16b', 'llama3.3:70b'],
    acceptedModels: ['qwen2.5-coder:32b', 'deepseek-coder-v2:16b', 'llama3.3:70b'],
  },
};

export function isAiProviderId(value: unknown): value is AiProviderId {
  return aiProviderGuard.isValid(value);
}

export function getAiProviderDescriptor(provider: AiProviderId): AiProviderDescriptor {
  return AI_PROVIDER_CATALOG[provider];
}

export function isModelValidForProvider(provider: AiProviderId, model: string): boolean {
  const trimmed = model.trim();
  if (trimmed.length === 0) return false;
  return AI_PROVIDER_CATALOG[provider].acceptedModels.includes(trimmed);
}

export function validateProviderAndModel(
  rawProvider: unknown,
  rawModel: unknown,
): { ok: true; provider: AiProviderId; model: string } | { ok: false; reason: string } {
  if (!isAiProviderId(rawProvider)) {
    return { ok: false, reason: UNSUPPORTED_AI_PROVIDER_ERROR };
  }
  if (typeof rawModel !== 'string' || !isModelValidForProvider(rawProvider, rawModel)) {
    return { ok: false, reason: INVALID_AI_MODEL_ERROR };
  }
  return { ok: true, provider: rawProvider, model: rawModel.trim() };
}

export function formatActiveEngineLabel(provider: AiProviderId, model: string): string {
  return `${AI_PROVIDER_CATALOG[provider].displayName} / ${model}`;
}

export function toLegacyClaudeModel(model: string): 'haiku' | 'sonnet' | 'opus' {
  const normalized = model.toLowerCase();
  if (normalized.includes('opus')) return 'opus';
  if (normalized.includes('haiku')) return 'haiku';
  return 'sonnet';
}

export function inferProviderFromModel(model: string): AiProviderId {
  const normalized = model.trim().toLowerCase();
  if (
    normalized.startsWith('gpt-') ||
    normalized.startsWith('o1') ||
    normalized.startsWith('o3') ||
    normalized.startsWith('o4')
  ) {
    return 'openai';
  }
  if (normalized.startsWith('gemini-')) {
    return 'gemini';
  }
  if (
    normalized.includes(':') ||
    AI_PROVIDER_CATALOG.ollama.acceptedModels.some((entry) => entry.toLowerCase() === normalized)
  ) {
    return 'ollama';
  }
  return 'anthropic';
}
