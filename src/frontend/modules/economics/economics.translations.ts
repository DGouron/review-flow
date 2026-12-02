import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

/** Texts the legacy sheet shows in English, or in French, whatever the language. */
const LEGACY_TEXTS: Readonly<Record<string, string>> = {
  'economics.tokenUsageHeader': 'Token usage',
  'economics.tokenUsageEmpty': 'No reviews yet — nothing to bill.',
  'economics.tokenUsageFailed': 'Unable to load token usage.',
  'economics.tokenCount': '{{count}} tokens',
  'economics.budgetExceeded': 'Budget exceeded',
  'economics.remaining': 'Remaining: {{amount}}',
  'economics.saved': 'Saved',
  'economics.saveFailed': 'Failed',
  'economics.networkError': 'Network error',
  'economics.exceededToast':
    'Budget dépassé — review !{{mrNumber}} bloquée ({{consumed}}$ / {{limit}}$)',
};

export const economicsTranslations: TranslationDictionary = {
  en: {
    ...LEGACY_TEXTS,
    'economics.sheetTitle': 'AI Economics & Budget',
    'economics.tokenUsageTitle': 'Token usage',
    'economics.monthlyBudgetTitle': 'Monthly budget',
    'economics.sessions': '{{count}} sessions this month',
    'economics.medianMergeRequest': 'Median pull request: {{cost}}',
    'economics.jobType.review': 'Review',
    'economics.jobType.followup': 'Follow-up',
    'economics.loadingError': 'Loading error',
    'economics.cap': 'Cap:',
    'economics.apply': 'Apply',
  },
  fr: {
    ...LEGACY_TEXTS,
    'economics.sheetTitle': 'Économie & Budget IA',
    'economics.tokenUsageTitle': 'Consommation de tokens',
    'economics.monthlyBudgetTitle': 'Budget mensuel',
    'economics.sessions': '{{count}} sessions ce mois-ci',
    'economics.medianMergeRequest': 'PR médiane : {{cost}}',
    'economics.jobType.review': 'Revue',
    'economics.jobType.followup': 'Suivi',
    'economics.loadingError': 'Erreur de chargement',
    'economics.cap': 'Plafond :',
    'economics.apply': 'Appliquer',
  },
};
