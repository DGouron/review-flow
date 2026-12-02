import { ResolveReaderLanguageUseCase } from '@/frontend/modules/stats/usecases/resolveReaderLanguage.usecase.js';
import {
  StubReaderPreferencesGateway,
  StubServerLanguageGateway,
} from '@/tests/stubs/frontend/stats.stub.js';

function resolveWith(
  serverLanguage: StubServerLanguageGateway['language'],
  stored: 'en' | 'fr' | null,
) {
  const server = new StubServerLanguageGateway();
  server.language = serverLanguage;
  const preferences = new StubReaderPreferencesGateway();
  preferences.storedLanguage = stored;
  return {
    preferences,
    resolving: new ResolveReaderLanguageUseCase(server, preferences).execute(),
  };
}

describe('ResolveReaderLanguageUseCase', () => {
  it('takes the server language and keeps a browser copy of it', async () => {
    const { preferences, resolving } = resolveWith('fr', 'en');

    expect(await resolving).toBe('fr');
    expect(preferences.storedLanguage).toBe('fr');
  });

  it('falls back to the browser copy when the server sets no language', async () => {
    const { resolving } = resolveWith(null, 'fr');

    expect(await resolving).toBe('fr');
  });

  it('falls back to the browser copy when the server is unreachable', async () => {
    const { resolving } = resolveWith(new TypeError('Failed to fetch'), 'fr');

    expect(await resolving).toBe('fr');
  });

  it('answers no language when neither the server nor the browser knows one', async () => {
    const { resolving } = resolveWith(null, null);

    expect(await resolving).toBeNull();
  });
});
