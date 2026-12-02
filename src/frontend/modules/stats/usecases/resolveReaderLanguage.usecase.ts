import type { ReaderPreferencesGateway } from '@/frontend/modules/stats/entities/readerPreferences.gateway.js';
import type { ServerLanguageGateway } from '@/frontend/modules/stats/entities/serverLanguage.gateway.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/**
 * The server language is shared by every browser and drives the AI briefs, so it wins;
 * the browser copy only covers a server that has not answered.
 */
export class ResolveReaderLanguageUseCase implements UseCase<void, Promise<Language | null>> {
  constructor(
    private readonly serverLanguageGateway: ServerLanguageGateway,
    private readonly readerPreferencesGateway: ReaderPreferencesGateway,
  ) {}

  async execute(): Promise<Language | null> {
    const serverLanguage = await this.fetchServerLanguage();
    if (serverLanguage === null) return this.readerPreferencesGateway.readLanguage();
    this.readerPreferencesGateway.writeLanguage(serverLanguage);
    return serverLanguage;
  }

  private async fetchServerLanguage(): Promise<Language | null> {
    try {
      return await this.serverLanguageGateway.fetchLanguage();
    } catch {
      return null;
    }
  }
}
