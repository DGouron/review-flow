import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

export const serverStatusTranslations: TranslationDictionary = {
  en: {
    'serverStatus.loading': 'Checking server…',
    'serverStatus.version': 'v{{version}}',
    'serverStatus.updateAvailable': 'Update available: v{{version}}',
    'serverStatus.unreachable': 'Server unreachable',
    'serverStatus.refresh': 'Refresh',
  },
  fr: {
    'serverStatus.loading': 'Vérification du serveur…',
    'serverStatus.version': 'v{{version}}',
    'serverStatus.updateAvailable': 'Mise à jour disponible : v{{version}}',
    'serverStatus.unreachable': 'Serveur injoignable',
    'serverStatus.refresh': 'Rafraîchir',
  },
};
