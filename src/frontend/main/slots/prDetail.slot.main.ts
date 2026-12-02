import type { ThreadBubble } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberChat.controller.js';
import { composePullRequestDetail } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.composition.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import { WindowDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import { BrowserAnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';
import { FetchTextStreamClient } from '@/frontend/shared/stream/fetchTextStream.js';

function element(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function canvasById(id: string): HTMLCanvasElement | null {
  const found = element(id);
  return found instanceof HTMLCanvasElement ? found : null;
}

/** `#ember-thread` grows bubble by bubble, so its `role="log"` announces new ones only. */
function appendBubble(thread: HTMLElement, bubble: SafeHtml): ThreadBubble {
  thread.insertAdjacentHTML('beforeend', bubble.toString());
  const appended = thread.lastElementChild;
  const body = appended?.querySelector('.ember-chat-panel__body');
  if (!(appended instanceof HTMLElement) || !(body instanceof HTMLElement)) {
    throw new Error('Missing Ember bubble');
  }
  return { body, classList: appended.classList };
}

/**
 * PR detail panel and Ember — `#side-panel`, `#side-drawer-overlay`, `#open-ember-drawer-btn`,
 * the merge request sheet in `#mr-sheet-content` (closing `#mr-sheet` belongs to the shell). Lot 249.
 */
export const prDetailSlot: ViewSlot = {
  translations: [pullRequestDetailTranslations],
  mount(ports) {
    const panel = element('side-panel');
    const overlay = element('side-drawer-overlay');
    const tabs = element('panel-tabs');
    const pullRequest = element('panel-pr');
    const emberSection = element('ember-chat-panel');
    const stepPrevious = element('drawer-step-previous');
    const stepNext = element('drawer-step-next');
    const avatarCanvas = canvasById('ember-avatar');
    const contextTitle = element('ember-context-title');
    const contextEngine = element('ember-context-engine');
    const contextSummary = element('ember-context-summary');
    const suggestions = element('ember-suggestions');
    const thread = element('ember-thread');
    const status = element('ember-status');
    const retry = element('ember-retry');
    const form = element('ember-form');
    const input = element('ember-question');
    const inputLabel = element('i18n-ember-input-label');
    const send = element('i18n-ember-send');
    const sheet = element('mr-sheet');
    const sheetOverlay = element('mr-sheet-overlay');
    const sheetContent = element('mr-sheet-content');
    if (
      !panel ||
      !overlay ||
      !tabs ||
      !pullRequest ||
      !emberSection ||
      !stepPrevious ||
      !stepNext
    ) {
      return () => {};
    }
    if (!avatarCanvas || !contextTitle || !contextEngine || !contextSummary || !suggestions) {
      return () => {};
    }
    if (!thread || !status || !retry || !form || !(input instanceof HTMLInputElement)) {
      return () => {};
    }
    if (!inputLabel || !send || !sheet || !sheetOverlay || !sheetContent) return () => {};
    const module = composePullRequestDetail({
      ...ports,
      textStreamClient: new FetchTextStreamClient((url, init) => window.fetch(url, init)),
      animationFrames: new BrowserAnimationFrames(window),
      dialogs: new WindowDialogs(window),
      readCssVariable: (name) => getComputedStyle(avatarCanvas).getPropertyValue(name),
      pixelRatio: () => window.devicePixelRatio || 1,
    });
    return module.mount({
      sidePanel: {
        page: document,
        panel,
        overlay,
        tabs,
        pullRequest,
        emberSection,
        stepPrevious,
        stepNext,
      },
      emberChat: {
        section: emberSection,
        avatarCanvas,
        contextTitle,
        contextEngine,
        contextSummary,
        suggestions,
        thread: { append: (bubble) => appendBubble(thread, bubble) },
        status,
        retry,
        form,
        input,
        inputLabel,
        send,
      },
      mergeRequestSheet: {
        page: document,
        body: document.body,
        overlay: sheetOverlay,
        sheet,
        content: sheetContent,
        tokenUsage: () => element('sheet-token-usage'),
        scoreCanvas: () => canvasById('sheet-score-canvas'),
        issuesCanvas: () => canvasById('sheet-issues-canvas'),
      },
    });
  },
};
