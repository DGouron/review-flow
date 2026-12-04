import { z } from 'zod';

import type { ServerLanguageGateway } from '@/frontend/modules/stats/entities/serverLanguage.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { parseLanguage } from '@/frontend/shared/foundation/translator.js';

const settingsSchema = z.object({ language: z.unknown() });

export class ServerLanguageHttpGateway implements ServerLanguageGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchLanguage(): Promise<Language | null> {
    const response = await this.httpClient.get('/api/settings');
    const settings = settingsSchema.safeParse(response.body);
    if (!settings.success || typeof settings.data.language !== 'string') return null;
    return parseLanguage(settings.data.language);
  }
}
