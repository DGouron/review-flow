import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator, parseLanguage } from '@/frontend/shared/foundation/translator.js';

describe('parseLanguage', () => {
  it('accepts the supported languages only', () => {
    expect(parseLanguage('fr')).toBe('fr');
    expect(parseLanguage('en')).toBe('en');
    expect(parseLanguage('de')).toBeNull();
    expect(parseLanguage(null)).toBeNull();
  });
});

const statusTranslations: TranslationDictionary = {
  en: { 'status.version': 'Version {{version}}', 'status.title': 'Server' },
  fr: { 'status.version': 'Version {{version}}', 'status.title': 'Serveur' },
};

const queueTranslations: TranslationDictionary = {
  en: { 'queue.count': '{{count}} reviews, {{count}} total' },
  fr: { 'queue.count': '{{count}} reviews, {{count}} au total' },
};

describe('DictionaryTranslator', () => {
  it('translates a key in the current language', () => {
    const translator = new DictionaryTranslator('fr', [statusTranslations]);

    expect(translator.translate('status.title')).toBe('Serveur');
    expect(translator.language()).toBe('fr');
  });

  it('replaces every {{name}} placeholder', () => {
    const translator = new DictionaryTranslator('en', [statusTranslations, queueTranslations]);

    expect(translator.translate('status.version', { version: '4.0.1' })).toBe('Version 4.0.1');
    expect(translator.translate('queue.count', { count: 3 })).toBe('3 reviews, 3 total');
  });

  it('returns the key itself when the text is missing', () => {
    const translator = new DictionaryTranslator('en', [statusTranslations]);

    expect(translator.translate('unknown.key')).toBe('unknown.key');
  });

  it('switches language at runtime', () => {
    const translator = new DictionaryTranslator('en', [statusTranslations]);

    translator.setLanguage('fr');

    expect(translator.translate('status.title')).toBe('Serveur');
  });

  it('refuses two dictionaries declaring the same key', () => {
    const duplicate: TranslationDictionary = {
      en: { 'status.title': 'Other' },
      fr: {},
    };

    expect(() => new DictionaryTranslator('en', [statusTranslations, duplicate])).toThrow(
      'Duplicate translation key: status.title',
    );
  });
});
