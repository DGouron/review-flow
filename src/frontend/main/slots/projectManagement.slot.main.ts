import { composeProjectManagement } from '@/frontend/modules/projectManagement/projectManagement.composition.js';
import { projectManagementTranslations } from '@/frontend/modules/projectManagement/projectManagement.translations.js';
import { elementsWithin, fieldsWithin } from '@/frontend/shared/browser/elementLookups.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

/** Project management in the project switcher: `#manage-projects-toggle` + `#manage-panel`. */
export const projectManagementSlot: ViewSlot = {
  translations: [projectManagementTranslations],
  mount(ports) {
    const toggle = document.getElementById('manage-projects-toggle');
    const panel = document.getElementById('manage-panel');
    if (!toggle || !panel) return () => {};
    return composeProjectManagement({
      httpClient: ports.httpClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      repositories: ports.repositories,
      projectSelection: ports.projectSelection,
    }).mount({ toggle, panel, elements: elementsWithin(panel), fields: fieldsWithin(panel) });
  },
};
