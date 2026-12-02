export const AI_PROVIDER_IDS = ['anthropic', 'openai', 'gemini', 'ollama'] as const;

export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];

export const DEFAULT_AI_PROVIDER: AiProviderId = 'anthropic';

export type AiProviderDescriptor = {
  readonly id: AiProviderId;
  readonly displayName: string;
  readonly defaultModel: string;
  readonly isLocal: boolean;
  readonly models: readonly string[];
  readonly acceptedModels: readonly string[];
};

/** Same catalog as the legacy `aiProviderCatalog.js` (SPEC-241). */
export const AI_PROVIDER_CATALOG: Readonly<Record<AiProviderId, AiProviderDescriptor>> = {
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

export function parseAiProvider(provider: string | null): AiProviderId | null {
  return AI_PROVIDER_IDS.find((candidate) => candidate === provider) ?? null;
}

export function providerDescriptor(provider: string | null): AiProviderDescriptor | null {
  const providerId = parseAiProvider(provider);
  return providerId === null ? null : AI_PROVIDER_CATALOG[providerId];
}

export function isModelValidForProvider(provider: string | null, model: string | null): boolean {
  const descriptor = providerDescriptor(provider);
  if (!descriptor || model === null) return false;
  const trimmed = model.trim();
  return trimmed.length > 0 && descriptor.acceptedModels.includes(trimmed);
}

/** `<provider display name> / <model>`; unknown providers fall back to Anthropic, blank models to the default. */
export function formatActiveEngineLabel(provider: string | null, model: string | null): string {
  const descriptor = providerDescriptor(provider) ?? AI_PROVIDER_CATALOG[DEFAULT_AI_PROVIDER];
  const trimmedModel = model?.trim() ?? '';
  return `${descriptor.displayName} / ${trimmedModel.length > 0 ? trimmedModel : descriptor.defaultModel}`;
}
