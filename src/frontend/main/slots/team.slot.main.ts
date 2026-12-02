import type {
  DownloadedTextFile,
  TeamViewBrowser,
} from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/teamView.controller.js';
import { composeTeamIntelligence } from '@/frontend/modules/teamIntelligence/teamIntelligence.composition.js';
import { teamIntelligenceTranslations } from '@/frontend/modules/teamIntelligence/teamIntelligence.translations.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

function downloadTextFile(file: DownloadedTextFile): void {
  const url = URL.createObjectURL(new Blob([file.content], { type: file.mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const browser: TeamViewBrowser = {
  navigateTo: (url) => window.location.assign(url),
  downloadTextFile,
};

/**
 * Team — `#team-section` in `#view-team` (with `#open-stats-sheet-btn`) and `#pattern-action-modal`.
 * `#dev-sheet` stays inert: the developer sheet is unreachable since SPEC-240 (lot 254 deletes it).
 */
export const teamSlot: ViewSlot = {
  translations: [teamIntelligenceTranslations],
  mount(ports) {
    const section = document.getElementById('team-section');
    const title = document.getElementById('i18n-section-team');
    const subtitle = document.getElementById('i18n-team-subtitle');
    const statsLabel = document.getElementById('i18n-open-stats');
    const statsButton = document.getElementById('open-stats-sheet-btn');
    const content = document.getElementById('team-tab-content');
    const dialog = document.getElementById('pattern-action-modal');
    if (!section || !title || !subtitle || !statsLabel || !statsButton || !content) {
      return () => {};
    }
    if (!(dialog instanceof HTMLDialogElement)) return () => {};
    return composeTeamIntelligence({
      httpClient: ports.httpClient,
      realtimeClient: ports.realtimeClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      language: ports.language,
      projectSelection: ports.projectSelection,
      repositories: ports.repositories,
      navigation: ports.navigation,
      navigationBadges: ports.navigationBadges,
      reviewQueueRows: ports.reviewQueueRows,
      focusReviewQueue: ports.intents.focusReviewQueue,
      notifier: ports.notifier,
      loading: ports.loading,
      icons: ports.icons,
      clipboard: ports.clipboard,
      browser,
    }).mount({ section, title, subtitle, statsLabel, statsButton, content, dialog });
  },
};
