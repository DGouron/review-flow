import type {
  LanguageSettingGateway,
  ShellPreferencesGateway,
} from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Switches FR ↔ EN, stores it in the browser and, without waiting, on the server (failures ignored). */
export class ToggleLanguageUseCase implements UseCase<Language, Language> {
  constructor(
    private readonly shellPreferencesGateway: ShellPreferencesGateway,
    private readonly languageSettingGateway: LanguageSettingGateway,
  ) {}

  execute(current: Language): Language {
    const next: Language = current === 'fr' ? 'en' : 'fr';
    this.shellPreferencesGateway.writeLanguage(next);
    void this.saveOnServer(next);
    return next;
  }

  private async saveOnServer(language: Language): Promise<void> {
    try {
      await this.languageSettingGateway.saveServerLanguage(language);
    } catch {
      return;
    }
  }
}
