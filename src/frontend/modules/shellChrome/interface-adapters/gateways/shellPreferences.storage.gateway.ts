import type { ShellPreferencesGateway } from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import { parseTextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { parseLanguage } from '@/frontend/shared/foundation/translator.js';

export const LANGUAGE_STORAGE_KEY = 'review-flow-language';
export const TEXT_SIZE_STORAGE_KEY = 'review-flow-text-size';

export class ShellPreferencesStorageGateway implements ShellPreferencesGateway {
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

  writeTextSize(size: TextSize): void {
    this.storage.write(TEXT_SIZE_STORAGE_KEY, size);
  }
}
