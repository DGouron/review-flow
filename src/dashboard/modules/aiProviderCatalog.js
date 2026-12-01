/**
 * Dashboard module — Provider-agnostic AI provider catalog (SPEC-241).
 */

export const AI_PROVIDER_IDS = ['anthropic', 'openai', 'gemini', 'ollama'];
export const DEFAULT_AI_PROVIDER = 'anthropic';
export const UNSUPPORTED_AI_PROVIDER_ERROR = 'Fournisseur IA non supporté';
export const INVALID_AI_MODEL_ERROR = 'Modèle IA invalide pour le fournisseur sélectionné';

export const AI_PROVIDER_CATALOG = {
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

export function isSupportedProvider(provider) {
  return typeof provider === 'string' && AI_PROVIDER_IDS.includes(provider);
}

export function getProviderDescriptor(provider) {
  return isSupportedProvider(provider) ? AI_PROVIDER_CATALOG[provider] : null;
}

export function getModelsForProvider(provider) {
  return getProviderDescriptor(provider)?.models ?? [];
}

export function isModelValidForProvider(provider, model) {
  const descriptor = getProviderDescriptor(provider);
  if (!descriptor || typeof model !== 'string') return false;
  const trimmed = model.trim();
  return trimmed.length > 0 && descriptor.acceptedModels.includes(trimmed);
}

export function formatActiveEngineLabel(provider, model) {
  const descriptor = getProviderDescriptor(provider) ?? AI_PROVIDER_CATALOG[DEFAULT_AI_PROVIDER];
  const resolvedModel =
    typeof model === 'string' && model.trim().length > 0 ? model.trim() : descriptor.defaultModel;
  return `${descriptor.displayName} / ${resolvedModel}`;
}
