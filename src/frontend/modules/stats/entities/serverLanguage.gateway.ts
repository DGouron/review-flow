import type { Language } from '@/frontend/shared/foundation/translator.js';

export interface ServerLanguageGateway {
  /** The language set on the server, `null` when it sets none we know; rejects when unreachable. */
  fetchLanguage(): Promise<Language | null>;
}
