import type { TextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';

/** The browser copy of the dashboard shell preferences. */
export interface ReaderPreferencesGateway {
  readLanguage(): Language | null;
  writeLanguage(language: Language): void;
  readTextSize(): TextSize;
}
