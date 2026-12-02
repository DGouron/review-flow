import { ServerStatusPresenter } from '@/frontend/modules/serverStatus/interface-adapters/presenters/serverStatus.presenter.js';
import { serverStatusTranslations } from '@/frontend/modules/serverStatus/serverStatus.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ServerStatusBuilder } from '@/tests/builders/frontend/serverStatus.builder.js';

function presenterIn(language: 'en' | 'fr'): ServerStatusPresenter {
  return new ServerStatusPresenter(new DictionaryTranslator(language, [serverStatusTranslations]));
}

describe('ServerStatusPresenter', () => {
  it('presents the loading state', () => {
    expect(presenterIn('en').present({ kind: 'loading' })).toEqual({
      tone: 'loading',
      headline: 'Checking server…',
      details: [],
      refreshLabel: 'Refresh',
    });
  });

  it('presents the running version', () => {
    const status = new ServerStatusBuilder().withVersion('4.0.1').build();

    expect(presenterIn('en').present({ kind: 'available', status })).toEqual({
      tone: 'ok',
      headline: 'v4.0.1',
      details: [],
      refreshLabel: 'Refresh',
    });
  });

  it('presents the update notice when an update is available', () => {
    const status = new ServerStatusBuilder()
      .withVersion('4.0.1')
      .withUpdateAvailable('4.1.0')
      .build();

    expect(presenterIn('en').present({ kind: 'available', status })).toEqual({
      tone: 'warning',
      headline: 'v4.0.1',
      details: ['Update available: v4.1.0'],
      refreshLabel: 'Refresh',
    });
  });

  it('presents an unreachable server in french', () => {
    expect(presenterIn('fr').present({ kind: 'unreachable' })).toEqual({
      tone: 'error',
      headline: 'Serveur injoignable',
      details: [],
      refreshLabel: 'Rafraîchir',
    });
  });
});
