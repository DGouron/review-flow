import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

const STEP_LABELS = {
  'setupWizard.step.dependencies': 'Dependencies',
  'setupWizard.step.claude-login': 'Claude login',
  'setupWizard.step.daemon': 'Daemon',
  'setupWizard.step.secrets': 'Secrets',
  'setupWizard.step.add-project': 'Add project',
  'setupWizard.step.pipeline': 'Pipeline',
  'setupWizard.step.generate-files': 'Generate files',
  'setupWizard.step.register-project': 'Register project',
  'setupWizard.step.validate': 'Validate',
  'setupWizard.step.next-actions': 'Next actions',
};

/**
 * `fr` is the legacy page verbatim, its English step labels and screen-reader announcement included;
 * the page is pinned to `fr` (`setup.main.ts`).
 */
export const setupWizardTranslations: TranslationDictionary = {
  en: {
    ...STEP_LABELS,
    'setupWizard.announcement': 'Step {{position}} of {{total}}, {{status}}: {{label}}',
    'setupWizard.resume': '// RESUMING — Step {{position}}/{{total}}',
    'setupWizard.banner.done': '// SETUP COMPLETE',
    'setupWizard.banner.instructions': '// INSTRUCTIONS',
    'setupWizard.banner.warning': '// WARNING',
    'setupWizard.readOnly': '// SETUP ALREADY RUNNING in another tab',
    'setupWizard.avatar.status': '// STATE — {{state}}',
    'setupWizard.form.submit': 'Submit',
    'setupWizard.form.confirm': 'Confirm',
    'setupWizard.form.cancel': 'Cancel',
    'setupWizard.form.error.choiceNotOffered':
      'The selected choice is not one of the offered options',
    'setupWizard.form.error.selectionNotOffered':
      'A selected value is not one of the offered options',
    'setupWizard.form.error.sessionExpired': '// SESSION EXPIRED — relaunch the wizard',
    'setupWizard.form.error.refused': '// INPUT REFUSED by the server',
    'setupWizard.form.error.unreachable': '// SENDING FAILED — check the connection',
  },
  fr: {
    ...STEP_LABELS,
    'setupWizard.announcement': 'Step {{position}} of {{total}}, {{status}}: {{label}}',
    'setupWizard.resume': '// REPRISE — Étape {{position}}/{{total}}',
    'setupWizard.banner.done': '// SETUP TERMINÉ',
    'setupWizard.banner.instructions': '// INSTRUCTIONS',
    'setupWizard.banner.warning': '// ATTENTION',
    'setupWizard.readOnly': '// SETUP DÉJÀ EN COURS dans un autre onglet',
    'setupWizard.avatar.status': '// ÉTAT — {{state}}',
    'setupWizard.form.submit': 'Valider',
    'setupWizard.form.confirm': 'Confirmer',
    'setupWizard.form.cancel': 'Annuler',
    'setupWizard.form.error.choiceNotOffered':
      'Le choix sélectionné ne fait pas partie des options proposées',
    'setupWizard.form.error.selectionNotOffered':
      'Une valeur sélectionnée ne fait pas partie des options proposées',
    'setupWizard.form.error.sessionExpired': '// SESSION EXPIRÉE — relancez le wizard',
    'setupWizard.form.error.refused': '// ENTRÉE REFUSÉE par le serveur',
    'setupWizard.form.error.unreachable': '// ENVOI IMPOSSIBLE — vérifiez la connexion',
  },
};
