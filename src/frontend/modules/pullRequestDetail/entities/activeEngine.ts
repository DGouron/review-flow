import type { ProjectConfig } from '@/frontend/shared/shell/projectSelection.js';

/** The AI engine that writes the briefs and Ember answers of the project. */
export type ActiveEngine = {
  readonly provider: string;
  readonly model: string;
};

/** Legacy `activeEngineLabel` defaults: Anthropic / sonnet-4 until a project config says otherwise. */
export function activeEngineOf(
  config: Pick<ProjectConfig, 'provider' | 'model' | 'defaultModel'> | null,
): ActiveEngine {
  return {
    provider: config?.provider ?? 'anthropic',
    model: config?.model ?? config?.defaultModel ?? 'sonnet-4',
  };
}
