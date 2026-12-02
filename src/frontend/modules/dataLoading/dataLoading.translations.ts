import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

export const dataLoadingTranslations: TranslationDictionary = {
  en: {
    'dataLoading.status': 'Refreshing live status...',
    'dataLoading.reviewFiles': 'Loading review files...',
    'dataLoading.stats': 'Loading project stats...',
    'dataLoading.mrTracking': 'Refreshing MR tracking...',
    'dataLoading.data': 'Syncing dashboard data...',
  },
  fr: {
    'dataLoading.status': 'Rafraîchissement du statut en direct...',
    'dataLoading.reviewFiles': 'Chargement des fichiers de review...',
    'dataLoading.stats': 'Chargement des statistiques projet...',
    'dataLoading.mrTracking': 'Rafraîchissement du suivi MR...',
    'dataLoading.data': 'Synchronisation des données du dashboard...',
  },
};
