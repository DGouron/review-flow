import type { StatsPageBrowser } from '@/frontend/modules/stats/interface-adapters/controllers/statsPage.controller.js';
import { StatsPageController } from '@/frontend/modules/stats/interface-adapters/controllers/statsPage.controller.js';
import { ReaderPreferencesStorageGateway } from '@/frontend/modules/stats/interface-adapters/gateways/readerPreferences.storage.gateway.js';
import { ServerLanguageHttpGateway } from '@/frontend/modules/stats/interface-adapters/gateways/serverLanguage.http.gateway.js';
import { StatsHttpGateway } from '@/frontend/modules/stats/interface-adapters/gateways/stats.http.gateway.js';
import { StatsChartsPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsCharts.presenter.js';
import { StatsChartScenePresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsChartScene.presenter.js';
import { StatsContentPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsContent.presenter.js';
import { StatsHeaderPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsHeader.presenter.js';
import { LoadStatsProjectsUseCase } from '@/frontend/modules/stats/usecases/loadStatsProjects.usecase.js';
import { LoadStatsReportUseCase } from '@/frontend/modules/stats/usecases/loadStatsReport.usecase.js';
import { ReadTextSizeUseCase } from '@/frontend/modules/stats/usecases/readTextSize.usecase.js';
import { RecalculateStatsUseCase } from '@/frontend/modules/stats/usecases/recalculateStats.usecase.js';
import { ResolveReaderLanguageUseCase } from '@/frontend/modules/stats/usecases/resolveReaderLanguage.usecase.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type StatsModuleDependencies = {
  httpClient: HttpClient;
  storage: BrowserStorage;
  scheduler: Scheduler;
  translator: Translator;
  browser: StatsPageBrowser;
  projectPath: string | null;
};

export function composeStats(dependencies: StatsModuleDependencies): StatsPageController {
  const statsGateway = new StatsHttpGateway(dependencies.httpClient);
  const readerPreferences = new ReaderPreferencesStorageGateway(dependencies.storage);
  return new StatsPageController({
    readTextSize: new ReadTextSizeUseCase(readerPreferences),
    resolveReaderLanguage: new ResolveReaderLanguageUseCase(
      new ServerLanguageHttpGateway(dependencies.httpClient),
      readerPreferences,
    ),
    loadProjects: new LoadStatsProjectsUseCase(statsGateway),
    loadReport: new LoadStatsReportUseCase(statsGateway),
    recalculate: new RecalculateStatsUseCase(statsGateway),
    headerPresenter: new StatsHeaderPresenter(dependencies.translator),
    contentPresenter: new StatsContentPresenter(dependencies.translator),
    chartsPresenter: new StatsChartsPresenter(dependencies.translator),
    chartScenePresenter: new StatsChartScenePresenter(),
    browser: dependencies.browser,
    scheduler: dependencies.scheduler,
    projectPath: dependencies.projectPath,
  });
}
