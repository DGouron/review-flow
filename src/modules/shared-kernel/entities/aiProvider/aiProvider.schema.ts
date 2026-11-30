import { z } from 'zod';

export const AI_PROVIDER_IDS = ['anthropic', 'openai', 'gemini', 'ollama'] as const;

export const aiProviderIdSchema = z.enum(AI_PROVIDER_IDS);

export type AiProviderId = z.infer<typeof aiProviderIdSchema>;
