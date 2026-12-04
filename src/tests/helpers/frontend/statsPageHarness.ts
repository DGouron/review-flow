import type { StatsPageElements } from '@/frontend/modules/stats/interface-adapters/controllers/statsPage.controller.js';
import { composeStats } from '@/frontend/modules/stats/stats.composition.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';
import { ApiStatsReportPayloadBuilder } from '@/tests/builders/frontend/apiStatsReportPayload.builder.js';
import { FakeQueryableViewRoot } from '@/tests/stubs/frontend/fakeQueryableViewRoot.stub.js';
import { FakeStatsPageBrowser } from '@/tests/stubs/frontend/fakeStatsPageBrowser.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import { MemoryStorageArea } from '@/tests/stubs/frontend/memoryStorageArea.stub.js';

export const STATS_CANVAS_IDS = ['stats-activity', 'stats-score-trend', 'stats-reviews-per-month'];

export type RecordedRequest = { url: string; method: string; body: unknown };

type Answer = () => Response;

/** In-memory ReviewFlow server answering the endpoints the stats page calls. */
export class FakeStatsServer {
  readonly requests: RecordedRequest[] = [];
  settings: Answer = () => Response.json({ language: 'en' });
  projects: Answer = () =>
    Response.json({ projects: [{ project: 'storefront', path: '/repo/storefront' }] });
  report: Answer = () => Response.json(new ApiStatsReportPayloadBuilder().build());
  recalculate: Answer = () => Response.json({ status: 'started' });

  readonly fetch: FetchFunction = async (url, init) => {
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    this.requests.push({ url, method, body });
    return this.answerFor(url, method)();
  };

  requestedUrls(): string[] {
    return this.requests.map((request) => request.url);
  }

  private answerFor(url: string, method: string): Answer {
    if (url === '/api/settings') return this.settings;
    if (url === '/api/stats') return this.projects;
    if (url.startsWith('/api/stats?path=')) return this.report;
    if (url === '/api/stats/recalculate' && method === 'POST') return this.recalculate;
    return () => new Response('Not found', { status: 404 });
  }
}

export function fakeStatsPageElements() {
  return {
    page: new FakeViewRoot(),
    content: new FakeQueryableViewRoot(),
    projectSelect: { innerHTML: '' },
    recalculateButton: { disabled: false },
    currentViewLabel: { innerHTML: '' },
    backLabel: { innerHTML: '' },
    recalculateLabel: { innerHTML: '' },
    projectLabel: { innerHTML: '' },
  } satisfies StatsPageElements;
}

export function mountStatsPage(options: { projectPath: string | null; server?: FakeStatsServer }) {
  const server = options.server ?? new FakeStatsServer();
  const storageArea = new MemoryStorageArea();
  const scheduler = new ManualScheduler();
  const browser = new FakeStatsPageBrowser(STATS_CANVAS_IDS);
  const translator = new DictionaryTranslator('en', [statsTranslations]);
  browser.applyLanguage = (language) => {
    browser.appliedLanguages.push(language);
    translator.setLanguage(language);
  };
  const elements = fakeStatsPageElements();
  const controller = composeStats({
    httpClient: new FetchHttpClient(server.fetch),
    storage: new WebStorage(storageArea),
    scheduler,
    translator,
    browser,
    projectPath: options.projectPath,
  });
  return { server, storageArea, scheduler, browser, elements, controller };
}
