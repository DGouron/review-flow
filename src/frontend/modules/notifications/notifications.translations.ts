import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

export const notificationsTranslations: TranslationDictionary = {
  en: {
    'notifications.toast.reviewStarted': 'Review started for !{{mrNumber}}',
    'notifications.toast.followupStarted': 'Follow-up started for !{{mrNumber}}',
    'notifications.toast.reviewCompleted': 'Review completed for !{{mrNumber}}',
    'notifications.toast.followupCompleted': 'Follow-up completed for !{{mrNumber}}',
    'notifications.toast.reviewFailed': 'Review failed for !{{mrNumber}}',
    'notifications.desktop.reviewStarted': 'Review',
    'notifications.desktop.followupStarted': 'Follow-up',
    'notifications.desktop.reviewCompleted': 'Review done',
    'notifications.desktop.followupCompleted': 'Follow-up done',
    'notifications.desktop.reviewFailed': 'Review failed',
  },
  fr: {
    'notifications.toast.reviewStarted': 'Review démarrée pour !{{mrNumber}}',
    'notifications.toast.followupStarted': 'Follow-up démarré pour !{{mrNumber}}',
    'notifications.toast.reviewCompleted': 'Review terminée pour !{{mrNumber}}',
    'notifications.toast.followupCompleted': 'Follow-up terminé pour !{{mrNumber}}',
    'notifications.toast.reviewFailed': 'Review en échec pour !{{mrNumber}}',
    'notifications.desktop.reviewStarted': 'Review',
    'notifications.desktop.followupStarted': 'Follow-up',
    'notifications.desktop.reviewCompleted': 'Review terminée',
    'notifications.desktop.followupCompleted': 'Follow-up terminé',
    'notifications.desktop.reviewFailed': 'Review échouée',
  },
};
