import { composeSetupWizard } from '@/frontend/modules/setupWizard/setupWizard.composition.js';
import { setupWizardTranslations } from '@/frontend/modules/setupWizard/setupWizard.translations.js';
import { BrowserAnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import { EventSourceStreamClient } from '@/frontend/shared/foundation/eventSourceStreamClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { BrowserScheduler } from '@/frontend/shared/foundation/scheduler.js';
import { WindowStorageChanges } from '@/frontend/shared/foundation/storageChanges.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';

function requiredElement<Element extends HTMLElement>(
  selector: string,
  type: { new (): Element; prototype: Element },
): Element {
  const found = document.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`Setup page element missing: ${selector}`);
  return found;
}

function canvas2dSupported(): boolean {
  const probe = document.createElement('canvas');
  return typeof probe.getContext === 'function' && probe.getContext('2d') !== null;
}

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const avatarCanvas = requiredElement('#setup-avatar-canvas', HTMLCanvasElement);

const controller = composeSetupWizard({
  httpClient: new FetchHttpClient((url, init) => window.fetch(url, init)),
  eventStreamClient: new EventSourceStreamClient((url) => new EventSource(url)),
  storage: new WebStorage(window.localStorage),
  storageChanges: new WindowStorageChanges(window),
  scheduler: new BrowserScheduler(),
  animationFrames: new BrowserAnimationFrames(window),
  // The legacy setup page is French whatever the language preference.
  translator: new DictionaryTranslator('fr', [setupWizardTranslations]),
  environment: { canvasSupported: canvas2dSupported(), reducedMotion: prefersReducedMotion() },
  readCssVariable: (name) => getComputedStyle(avatarCanvas).getPropertyValue(name),
  navigate: (url) => window.location.assign(url),
});

controller.mount({
  shell: requiredElement('.setup-shell', HTMLElement),
  heading: requiredElement('#setup-heading', HTMLElement),
  banners: requiredElement('#setup-banners', HTMLElement),
  disconnectBanner: requiredElement('#setup-disconnect', HTMLElement),
  readOnlyBanner: requiredElement('#setup-readonly', HTMLElement),
  relaunchButton: requiredElement('#setup-relaunch', HTMLButtonElement),
  avatarPanel: requiredElement('#setup-avatar', HTMLElement),
  avatarCanvas,
  avatarStatus: requiredElement('#setup-avatar-status', HTMLElement),
  avatarForm: requiredElement('#setup-avatar-form', HTMLElement),
  steps: requiredElement('#setup-steps', HTMLElement),
  liveRegion: requiredElement('#setup-live', HTMLElement),
});
