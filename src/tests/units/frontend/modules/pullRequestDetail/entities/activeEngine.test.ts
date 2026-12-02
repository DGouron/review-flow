import { describe, expect, it } from 'vitest';

import { activeEngineOf } from '@/frontend/modules/pullRequestDetail/entities/activeEngine.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';

describe('active engine of the project', () => {
  it('is Anthropic / sonnet-4 until a project config is loaded', () => {
    expect(activeEngineOf(null)).toEqual({ provider: 'anthropic', model: 'sonnet-4' });
  });

  it('reads the provider and the model, else the default model', () => {
    const configured = new ProjectConfigBuilder().withEngine('openai', 'gpt-5').build();
    const withoutModel = { ...configured, model: null, defaultModel: 'gpt-4.1' };
    const withoutAnything = { ...configured, provider: null, model: null, defaultModel: null };

    expect(activeEngineOf(configured)).toEqual({ provider: 'openai', model: 'gpt-5' });
    expect(activeEngineOf(withoutModel)).toEqual({ provider: 'openai', model: 'gpt-4.1' });
    expect(activeEngineOf(withoutAnything)).toEqual({ provider: 'anthropic', model: 'sonnet-4' });
  });
});
