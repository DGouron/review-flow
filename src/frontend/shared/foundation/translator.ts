export type Language = 'en' | 'fr';

export type TranslationParameters = Readonly<Record<string, string | number>>;

/** One per module (`<module>.translations.ts`); the composition root merges them. */
export type TranslationDictionary = Readonly<Record<Language, Readonly<Record<string, string>>>>;

/** Port used by presenters: same `{{name}}` interpolation and missing-key fallback as legacy `i18n.js`. */
export interface Translator {
  language(): Language;
  translate(key: string, parameters?: TranslationParameters): string;
}

export function parseLanguage(value: string | null): Language | null {
  return value === 'en' || value === 'fr' ? value : null;
}

function mergeDictionaries(
  dictionaries: readonly TranslationDictionary[],
  language: Language,
): Map<string, string> {
  const merged = new Map<string, string>();
  for (const dictionary of dictionaries) {
    for (const [key, text] of Object.entries(dictionary[language])) {
      if (merged.has(key)) throw new Error(`Duplicate translation key: ${key}`);
      merged.set(key, text);
    }
  }
  return merged;
}

export class DictionaryTranslator implements Translator {
  private readonly texts: Readonly<Record<Language, Map<string, string>>>;

  constructor(
    private currentLanguage: Language,
    dictionaries: readonly TranslationDictionary[],
  ) {
    this.texts = {
      en: mergeDictionaries(dictionaries, 'en'),
      fr: mergeDictionaries(dictionaries, 'fr'),
    };
  }

  language(): Language {
    return this.currentLanguage;
  }

  setLanguage(language: Language): void {
    this.currentLanguage = language;
  }

  translate(key: string, parameters: TranslationParameters = {}): string {
    let text = this.texts[this.currentLanguage].get(key) ?? key;
    for (const [name, replacement] of Object.entries(parameters)) {
      text = text.replaceAll(`{{${name}}}`, String(replacement));
    }
    return text;
  }
}
