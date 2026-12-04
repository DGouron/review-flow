import type { GlobalReviewSettingsGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import { parseLanguage } from '@/frontend/shared/foundation/translator.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { LanguagePort } from '@/frontend/shared/shell/languageSwitch.js';

/** Legacy `changeLanguage`: the page speaks the chosen language at once, then the server keeps it. */
export class ChangeInterfaceLanguageUseCase implements UseCase<string, Promise<void>> {
  constructor(
    private readonly settingsGateway: GlobalReviewSettingsGateway,
    private readonly language: LanguagePort,
  ) {}

  async execute(value: string): Promise<void> {
    const language = parseLanguage(value);
    if (language === null) return;
    this.language.change(language);
    try {
      await this.settingsGateway.saveInterfaceLanguage(language);
    } catch {
      return;
    }
  }
}
