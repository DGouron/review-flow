import type { ReaderPreferencesGateway } from '@/frontend/modules/stats/entities/readerPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import { parseTextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { parseLanguage } from '@/frontend/shared/foundation/translator.js';

/** Same keys as the legacy dashboard shell, so the reader's choices carry across pages. */
export const LANGUAGE_STORAGE_KEY = 'review-flow-language';
export const TEXT_SIZE_STORAGE_KEY = 'review-flow-text-size';

export class ReaderPreferencesStorageGateway implements ReaderPreferencesGateway {
  constructor(private readonly storage: BrowserStorage) {}

  readLanguage(): Language | null {
    return parseLanguage(this.storage.read(LANGUAGE_STORAGE_KEY));
  }

  writeLanguage(language: Language): void {
    this.storage.write(LANGUAGE_STORAGE_KEY, language);
  }

  readTextSize(): TextSize {
    return parseTextSize(this.storage.read(TEXT_SIZE_STORAGE_KEY));
  }
}
