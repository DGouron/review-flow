import { composeSettings } from '@/frontend/modules/settings/settings.composition.js';
import { settingsTranslations } from '@/frontend/modules/settings/settings.translations.js';
import { elementsWithin, fieldsWithin } from '@/frontend/shared/browser/elementLookups.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

/** Settings dialog (`#settings-modal`), opened by `#open-settings-modal-btn` or `data-action="open-settings"`. */
export const settingsSlot: ViewSlot = {
  translations: [settingsTranslations],
  mount(ports) {
    const openButton = document.getElementById('open-settings-modal-btn');
    const dialog = document.getElementById('settings-modal');
    if (!openButton || !(dialog instanceof HTMLDialogElement)) return () => {};
    return composeSettings({
      httpClient: ports.httpClient,
      translator: ports.translator,
      language: ports.language,
      projectSelection: ports.projectSelection,
      repositories: ports.repositories,
      notifier: ports.notifier,
      slaImpactPreview: ports.slaImpactPreview,
    }).mount({
      page: document,
      openButton,
      dialog,
      elements: elementsWithin(dialog),
      fields: fieldsWithin(dialog),
    });
  },
};
