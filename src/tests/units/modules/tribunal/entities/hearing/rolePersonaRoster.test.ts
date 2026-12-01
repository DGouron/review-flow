import { describe, expect, it } from 'vitest';

import {
  resolveProviderDisplayName,
  resolveRolePersonaRoster,
} from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';

describe('rolePersonaRoster', () => {
  it('resolves all 7 roles with Dave and Zaz defaults and merges per-project overrides', () => {
    const roster = resolveRolePersonaRoster({
      greffe: { displayName: 'Dave Prime' },
      contradiction: { displayName: 'Zaz' },
    });

    expect(roster).toHaveLength(7);
    expect(roster.find((entry) => entry.role === 'greffe')?.displayName).toBe('Dave Prime');
    expect(roster.find((entry) => entry.role === 'contradiction')?.displayName).toBe('Zaz');
  });

  it('resolves provider display names without hardcoding Claude', () => {
    expect(resolveProviderDisplayName('gemini')).toBe('Google Gemini');
    expect(resolveProviderDisplayName('ollama')).toBe('Local (Ollama)');
    expect(resolveProviderDisplayName('Claude')).toBe('Anthropic');
  });
});
