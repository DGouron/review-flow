import { z } from 'zod';

import type { LanguageSettingGateway } from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { parseLanguage } from '@/frontend/shared/foundation/translator.js';

const settingsSchema = z.object({ language: z.unknown().optional() });

export class LanguageSettingHttpGateway implements LanguageSettingGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchServerLanguage(): Promise<Language | null> {
    const response = await this.httpClient.get('/api/settings');
    const settings = settingsSchema.parse(response.body);
    return parseLanguage(typeof settings.language === 'string' ? settings.language : null);
  }

  async saveServerLanguage(language: Language): Promise<void> {
    await this.httpClient.send('POST', '/api/settings/language', { language });
  }
}
