import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

/** The legacy panel speaks English and its messages French, whatever the language. */
const LEGACY_TEXTS: Readonly<Record<string, string>> = {
  'projectManagement.add': 'Add',
  'projectManagement.pathPlaceholder': '/absolute/path/to/project',
  'projectManagement.toggleRow': 'Toggle {{name}}',
  'projectManagement.removeRow': 'Remove {{name}}',
  'projectManagement.pathRequired': 'Chemin du projet requis',
  'projectManagement.pathNotAbsolute': 'Le chemin doit être absolu',
  'projectManagement.unknownError': 'Erreur inconnue',
  'projectManagement.networkError': 'Erreur réseau',
};

export const projectManagementTranslations: TranslationDictionary = {
  en: LEGACY_TEXTS,
  fr: LEGACY_TEXTS,
};
