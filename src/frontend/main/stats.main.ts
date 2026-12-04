import { projectPathOfQuery } from '@/frontend/modules/stats/entities/statsProject.js';
import type {
  StatsPageBrowser,
  StatsPageElements,
} from '@/frontend/modules/stats/interface-adapters/controllers/statsPage.controller.js';
import { composeStats } from '@/frontend/modules/stats/stats.composition.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { BrowserScheduler } from '@/frontend/shared/foundation/scheduler.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';

const translator = new DictionaryTranslator('en', [statsTranslations]);

/** `vendor/lucide-local.js` (loaded by stats.html) swaps every `<i data-lucide>` for its SVG. */
function refreshLucideIcons(): void {
  const lucide: unknown = Reflect.get(window, 'lucide');
  if (typeof lucide !== 'object' || lucide === null || !('createIcons' in lucide)) return;
  if (typeof lucide.createIcons === 'function') lucide.createIcons();
}

const browser: StatsPageBrowser = {
  applyLanguage: (language) => {
    translator.setLanguage(language);
    document.documentElement.lang = language;
  },
  applyTextSize: (size) => {
    document.documentElement.dataset.textSize = size;
  },
  refreshIcons: refreshLucideIcons,
  requestFrame: (task) => {
    const handle = window.requestAnimationFrame(() => task());
    return () => window.cancelAnimationFrame(handle);
  },
  onResize: (listener) => {
    window.addEventListener('resize', listener);
    return () => window.removeEventListener('resize', listener);
  },
  findCanvas: (canvasId) => {
    const element = document.getElementById(canvasId);
    return element instanceof HTMLCanvasElement ? element : null;
  },
  pixelRatio: () => window.devicePixelRatio || 1,
  navigateTo: (url) => window.location.assign(url),
  reload: () => window.location.reload(),
};

function byId(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function pageElements(): StatsPageElements | null {
  const content = byId('stats-content');
  const projectSelect = byId('stats-project-select');
  const recalculateButton = byId('recalculate-btn');
  const currentViewLabel = byId('stats-nav-label');
  const backLabel = byId('stats-back-label');
  const recalculateLabel = byId('recalculate-label');
  const projectLabel = byId('stats-project-label');
  if (!content || !projectSelect || !currentViewLabel || !backLabel) return null;
  if (!(recalculateButton instanceof HTMLButtonElement) || !recalculateLabel || !projectLabel) {
    return null;
  }
  return {
    page: document.body,
    content,
    projectSelect,
    recalculateButton,
    currentViewLabel,
    backLabel,
    recalculateLabel,
    projectLabel,
  };
}

const elements = pageElements();
if (elements) {
  composeStats({
    httpClient: new FetchHttpClient((url, init) => window.fetch(url, init)),
    storage: new WebStorage(window.localStorage),
    scheduler: new BrowserScheduler(),
    translator,
    browser,
    projectPath: projectPathOfQuery(window.location.search),
  }).mount(elements);
}
