import { StatsPageController } from '@/frontend/modules/stats/interface-adapters/controllers/statsPage.controller.js';
import { StatsChartsPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsCharts.presenter.js';
import { StatsChartScenePresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsChartScene.presenter.js';
import { StatsContentPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsContent.presenter.js';
import { StatsHeaderPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsHeader.presenter.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import { LoadStatsProjectsUseCase } from '@/frontend/modules/stats/usecases/loadStatsProjects.usecase.js';
import { LoadStatsReportUseCase } from '@/frontend/modules/stats/usecases/loadStatsReport.usecase.js';
import { ReadTextSizeUseCase } from '@/frontend/modules/stats/usecases/readTextSize.usecase.js';
import { RecalculateStatsUseCase } from '@/frontend/modules/stats/usecases/recalculateStats.usecase.js';
import { ResolveReaderLanguageUseCase } from '@/frontend/modules/stats/usecases/resolveReaderLanguage.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  fakeStatsPageElements,
  STATS_CANVAS_IDS,
} from '@/tests/helpers/frontend/statsPageHarness.js';
import { FakeStatsPageBrowser } from '@/tests/stubs/frontend/fakeStatsPageBrowser.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  StubReaderPreferencesGateway,
  StubServerLanguageGateway,
  StubStatsGateway,
} from '@/tests/stubs/frontend/stats.stub.js';

function controllerFor(
  projectPath: string | null,
  canvasIds: readonly string[] = STATS_CANVAS_IDS,
) {
  const statsGateway = new StubStatsGateway();
  const serverLanguage = new StubServerLanguageGateway();
  const preferences = new StubReaderPreferencesGateway();
  const browser = new FakeStatsPageBrowser(canvasIds);
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [statsTranslations]);
  const controller = new StatsPageController({
    readTextSize: new ReadTextSizeUseCase(preferences),
    resolveReaderLanguage: new ResolveReaderLanguageUseCase(serverLanguage, preferences),
    loadProjects: new LoadStatsProjectsUseCase(statsGateway),
    loadReport: new LoadStatsReportUseCase(statsGateway),
    recalculate: new RecalculateStatsUseCase(statsGateway),
    headerPresenter: new StatsHeaderPresenter(translator),
    contentPresenter: new StatsContentPresenter(translator),
    chartsPresenter: new StatsChartsPresenter(translator),
    chartScenePresenter: new StatsChartScenePresenter(),
    browser,
    scheduler,
    projectPath,
  });
  return { controller, statsGateway, serverLanguage, preferences, browser, scheduler };
}

describe('StatsPageController', () => {
  it('applies the stored text size before the language is even known', () => {
    const { controller, preferences, browser } = controllerFor('/repo');
    preferences.textSize = 'large';

    controller.mount(fakeStatsPageElements());

    expect(browser.appliedTextSizes).toEqual(['large']);
    expect(browser.appliedLanguages).toEqual([]);
  });

  it('keeps the page language when neither the server nor the browser knows one', async () => {
    const { controller, serverLanguage, browser } = controllerFor('/repo');
    serverLanguage.language = null;
    const elements = fakeStatsPageElements();

    controller.mount(elements);
    await flushPendingWork();

    expect(browser.appliedLanguages).toEqual([]);
    expect(elements.backLabel.innerHTML).toBe('Back to dashboard');
  });

  it('leaves the project selector empty when the projects cannot be loaded', async () => {
    const { controller, statsGateway } = controllerFor('/repo');
    statsGateway.projects = new TypeError('Failed to fetch');
    const elements = fakeStatsPageElements();

    controller.mount(elements);
    await flushPendingWork();

    expect(elements.projectSelect.innerHTML).toBe('');
  });

  it('draws no chart and refreshes the icons once when there is no report', async () => {
    const { controller, browser } = controllerFor(null);

    controller.mount(fakeStatsPageElements());
    await flushPendingWork();
    browser.resize();
    browser.runFrames();

    expect(browser.iconRefreshCount).toBe(1);
    expect(browser.paintCount('stats-activity')).toBe(0);
  });

  it('draws the charts once per frame however many resizes happen', async () => {
    const { controller, browser } = controllerFor('/repo');
    controller.mount(fakeStatsPageElements());
    await flushPendingWork();

    browser.resize();
    browser.resize();

    expect(browser.pendingFrameCount()).toBe(1);
    browser.runFrames();
    expect(browser.paintCount('stats-score-trend')).toBe(1);
  });

  it('skips a chart whose canvas is missing', async () => {
    const { controller, browser } = controllerFor('/repo', ['stats-score-trend']);
    controller.mount(fakeStatsPageElements());
    await flushPendingWork();

    browser.runFrames();

    expect(browser.paintCount('stats-score-trend')).toBe(1);
  });

  it('keeps the developer filter when the charts are redrawn on resize', async () => {
    const { controller, statsGateway, browser } = controllerFor('/repo');
    const elements = fakeStatsPageElements();
    controller.mount(elements);
    await flushPendingWork();

    elements.page.clickAction('filter-score-trend', { dev: 'nobody' });
    browser.resize();
    browser.runFrames();

    expect(statsGateway.requestedReports).toEqual(['/repo']);
    expect(browser.canvases.get('stats-score-trend')?.context.filledTexts()).toEqual([
      'Not enough data',
    ]);
  });

  it('ignores a project change that carries no value', async () => {
    const { controller, browser } = controllerFor('/repo');
    const elements = fakeStatsPageElements();
    controller.mount(elements);

    elements.page.dispatch('change', {
      closest: () => ({ dataset: { action: 'switch-project' } }),
    });

    expect(browser.navigations).toEqual([]);
  });

  it('does not recalculate a page without project', async () => {
    const { controller, statsGateway } = controllerFor(null);
    const elements = fakeStatsPageElements();
    controller.mount(elements);

    elements.page.clickAction('recalculate-stats');
    await flushPendingWork();

    expect(elements.recalculateButton.disabled).toBe(false);
    expect(statsGateway.recalculatedProjects).toEqual([]);
  });

  it('stops listening and drawing once unmounted', async () => {
    const { controller, browser } = controllerFor('/repo');
    const elements = fakeStatsPageElements();
    const unmount = controller.mount(elements);
    await flushPendingWork();

    unmount();

    expect(browser.pendingFrameCount()).toBe(0);
    expect(browser.resizeListenerCount()).toBe(0);
    expect(elements.page.listenerCount('click')).toBe(0);
    expect(elements.page.listenerCount('change')).toBe(0);
  });
});
