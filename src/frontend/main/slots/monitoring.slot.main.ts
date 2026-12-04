import { composeMonitoring } from '@/frontend/modules/monitoring/monitoring.composition.js';
import { monitoringTranslations } from '@/frontend/modules/monitoring/monitoring.translations.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

/** Monitoring — `#view-monitoring` (header texts, `#monitoring-refresh-btn`, `#monitoring-section`) (lot 251). */
export const monitoringSlot: ViewSlot = {
  translations: [monitoringTranslations],
  mount(ports) {
    const view = document.getElementById('view-monitoring');
    const title = document.getElementById('i18n-view-monitoring');
    const subtitle = document.getElementById('i18n-monitoring-subtitle');
    const refreshLabel = document.getElementById('i18n-monitoring-refresh');
    const section = document.getElementById('monitoring-section');
    if (!view || !title || !subtitle || !refreshLabel || !section) return () => {};
    return composeMonitoring({
      httpClient: ports.httpClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      language: ports.language,
      navigation: ports.navigation,
      projectSelection: ports.projectSelection,
      reviewCapacity: ports.reviewCapacity,
    }).mount({ view, title, subtitle, refreshLabel, section });
  },
};
