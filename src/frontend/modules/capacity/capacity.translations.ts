import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

export const capacityTranslations: TranslationDictionary = {
  en: {
    'capacity.title': 'Reviews running across all projects / parallel capacity',
    'capacity.saturated': 'Capacity reached: the next reviews wait in the queue',
    'capacity.popoverTitle': 'AI Workers',
    'capacity.idle': 'No AI review running right now.',
    'capacity.summary': '{{running}}/{{max}} running · {{queued}} queued',
  },
  fr: {
    'capacity.title': 'Reviews en cours, tous projets confondus / capacité en parallèle',
    'capacity.saturated': 'Capacité atteinte : les prochaines reviews attendent dans la file',
    'capacity.popoverTitle': 'Workers IA',
    'capacity.idle': 'Aucune review IA en cours actuellement.',
    'capacity.summary': '{{running}}/{{max}} en cours · {{queued}} en attente',
  },
};
