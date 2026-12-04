import { composeOverview } from '@/frontend/modules/overview/overview.composition.js';
import { overviewTranslations } from '@/frontend/modules/overview/overview.translations.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

/** Multi-project overview: the content of `#overview-section` (its visibility follows the shell). */
export const overviewSlot: ViewSlot = {
  translations: [overviewTranslations],
  mount(ports) {
    const root = document.getElementById('overview-section');
    if (!root) return () => {};
    return composeOverview({
      httpClient: ports.httpClient,
      realtimeClient: ports.realtimeClient,
      translator: ports.translator,
      language: ports.language,
      projectSelection: ports.projectSelection,
    }).mount(root);
  },
};
