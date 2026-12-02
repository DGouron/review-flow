import type { Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';
import type { DictionaryTranslator, Language } from '@/frontend/shared/foundation/translator.js';
import type { Listener, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';

/** Switches the page translator, then tells every view to render again (legacy `applyLanguage`). */
export class LanguageSwitch implements ReadableValue<Language> {
  private readonly language: ObservableValue<Language>;

  constructor(private readonly translator: DictionaryTranslator) {
    this.language = new ObservableValue(translator.language());
  }

  current(): Language {
    return this.language.current();
  }

  subscribe(listener: Listener<Language>): Unsubscribe {
    return this.language.subscribe(listener);
  }

  change(language: Language): void {
    this.translator.setLanguage(language);
    this.language.set(language);
  }
}
