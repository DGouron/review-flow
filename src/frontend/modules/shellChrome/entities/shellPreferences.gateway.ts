import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';

export interface ShellPreferencesGateway {
  readLanguage(): Language | null;
  writeLanguage(language: Language): void;
  readTextSize(): TextSize;
  writeTextSize(size: TextSize): void;
}

export interface LanguageSettingGateway {
  /** `null` when the server keeps no language; rejects when it cannot be reached. */
  fetchServerLanguage(): Promise<Language | null>;
  saveServerLanguage(language: Language): Promise<void>;
}
