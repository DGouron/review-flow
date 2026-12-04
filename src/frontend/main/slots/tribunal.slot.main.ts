import { composeTribunal } from '@/frontend/modules/tribunal/tribunal.composition.js';
import { tribunalTranslations } from '@/frontend/modules/tribunal/tribunal.translations.js';
import {
  BrowserImageLoader,
  BrowserInteractiveCanvas,
} from '@/frontend/shared/browser/browserPaintCanvas.js';
import { BrowserAnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Tribunal — `#tribunal-section` in `#view-tribunal` (lot 253). */
export const tribunalSlot: ViewSlot = {
  translations: [tribunalTranslations],
  mount(ports) {
    const root = document.getElementById('tribunal-section');
    if (!root) return () => {};
    return composeTribunal({
      httpClient: ports.httpClient,
      realtimeClient: ports.realtimeClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      animationFrames: new BrowserAnimationFrames(window),
      images: new BrowserImageLoader(),
      pixelRatio: () => window.devicePixelRatio,
      shell: {
        language: ports.language,
        projectSelection: ports.projectSelection,
        navigation: ports.navigation,
        navigationBadges: ports.navigationBadges,
        icons: ports.icons,
        openTribunalRequests: ports.intents.openTribunal,
      },
      crossView: {
        openMergeRequestDetail: (mergeRequestId) =>
          ports.intents.openMergeRequestDetail.request({ mergeRequestId }),
        // Legacy `open-settings` ran the same `openSettingsModal` as the header button (lot 252).
        openProjectSettings: () => document.getElementById('open-settings-modal-btn')?.click(),
      },
      environment: {
        reducedMotion: prefersReducedMotion,
        findCanvas: () => {
          const canvas = root.querySelector('#tribunal-canvas');
          return canvas instanceof HTMLCanvasElement ? new BrowserInteractiveCanvas(canvas) : null;
        },
      },
    }).mount(root);
  },
};
