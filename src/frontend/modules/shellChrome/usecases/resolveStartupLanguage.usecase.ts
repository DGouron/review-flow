import type {
  LanguageSettingGateway,
  ShellPreferencesGateway,
} from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/**
 * Legacy `loadLanguageSetting` + `resolveLanguage`: the server language is shared by every browser
 * and drives the AI briefs, so it wins and is stored; without one the stored language stays.
 * `null` when the server cannot be reached (nothing to apply).
 */
export class ResolveStartupLanguageUseCase implements UseCase<void, Promise<Language | null>> {
  constructor(
    private readonly languageSettingGateway: LanguageSettingGateway,
    private readonly shellPreferencesGateway: ShellPreferencesGateway,
  ) {}

  async execute(): Promise<Language | null> {
    let serverLanguage: Language | null;
    try {
      serverLanguage = await this.languageSettingGateway.fetchServerLanguage();
    } catch {
      return null;
    }
    if (serverLanguage === null) return this.shellPreferencesGateway.readLanguage();
    this.shellPreferencesGateway.writeLanguage(serverLanguage);
    return serverLanguage;
  }
}
