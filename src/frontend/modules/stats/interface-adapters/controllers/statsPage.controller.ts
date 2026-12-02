import { ALL_DEVELOPERS } from '@/frontend/modules/stats/entities/developerFilter.js';
import type { TextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import { statsPageLocationOf } from '@/frontend/modules/stats/entities/statsProject.js';
import type { StatsReport } from '@/frontend/modules/stats/entities/statsReport.js';
import type { StatsChartsPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsCharts.presenter.js';
import type { StatsChartScenePresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsChartScene.presenter.js';
import type { StatsContentPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsContent.presenter.js';
import type { StatsHeaderPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsHeader.presenter.js';
import type { StatsChartViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsChart.viewModel.js';
import { statsContentView } from '@/frontend/modules/stats/interface-adapters/views/statsContent.view.js';
import {
  headerLabelView,
  projectOptionsView,
} from '@/frontend/modules/stats/interface-adapters/views/statsHeader.view.js';
import type { LoadStatsProjectsUseCase } from '@/frontend/modules/stats/usecases/loadStatsProjects.usecase.js';
import type { LoadStatsReportUseCase } from '@/frontend/modules/stats/usecases/loadStatsReport.usecase.js';
import type { ReadTextSizeUseCase } from '@/frontend/modules/stats/usecases/readTextSize.usecase.js';
import type { RecalculateStatsUseCase } from '@/frontend/modules/stats/usecases/recalculateStats.usecase.js';
import type { ResolveReaderLanguageUseCase } from '@/frontend/modules/stats/usecases/resolveReaderLanguage.usecase.js';
import type { ChartCanvas } from '@/frontend/shared/charts/chartCanvas.js';
import { paintChart } from '@/frontend/shared/charts/chartCanvas.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type {
  ActionElement,
  ActionRoot,
  ViewTarget,
} from '@/frontend/shared/foundation/domSeam.js';
import type { QueryableRoot } from '@/frontend/shared/foundation/elementQuerySeam.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';

export const RELOAD_DELAY_AFTER_RECALCULATION_MILLISECONDS = 1500;

/** The browser around the page, implemented by `stats.main.ts`. */
export interface StatsPageBrowser {
  applyLanguage(language: Language): void;
  applyTextSize(size: TextSize): void;
  refreshIcons(): void;
  requestFrame(task: () => void): Cancel;
  onResize(listener: () => void): () => void;
  findCanvas(canvasId: string): ChartCanvas | null;
  pixelRatio(): number;
  navigateTo(url: string): void;
  reload(): void;
}

/** The elements of `stats.html` the page writes to or listens on. */
export type StatsPageElements = {
  readonly page: ActionRoot;
  readonly content: ViewTarget & QueryableRoot;
  readonly projectSelect: ViewTarget;
  readonly recalculateButton: { disabled: boolean };
  readonly currentViewLabel: ViewTarget;
  readonly backLabel: ViewTarget;
  readonly recalculateLabel: ViewTarget;
  readonly projectLabel: ViewTarget;
};

export type StatsPageControllerDependencies = {
  readTextSize: ReadTextSizeUseCase;
  resolveReaderLanguage: ResolveReaderLanguageUseCase;
  loadProjects: LoadStatsProjectsUseCase;
  loadReport: LoadStatsReportUseCase;
  recalculate: RecalculateStatsUseCase;
  headerPresenter: StatsHeaderPresenter;
  contentPresenter: StatsContentPresenter;
  chartsPresenter: StatsChartsPresenter;
  chartScenePresenter: StatsChartScenePresenter;
  browser: StatsPageBrowser;
  scheduler: Scheduler;
  projectPath: string | null;
};

function selectedValueOf(element: ActionElement): string | null {
  return 'value' in element && typeof element.value === 'string' ? element.value : null;
}

export class StatsPageController {
  private report: StatsReport | null = null;
  private developer: string = ALL_DEVELOPERS;
  private cancelFrame: Cancel | null = null;

  constructor(private readonly dependencies: StatsPageControllerDependencies) {}

  /** Boots the page (preferences, labels, projects, report) and binds its interactions. */
  mount(elements: StatsPageElements): () => void {
    const stops = [
      delegateActions(elements.page, 'click', {
        'filter-score-trend': (element) => this.selectDeveloper(elements, element),
        'recalculate-stats': () => void this.recalculate(elements),
      }),
      delegateActions(elements.page, 'change', {
        'switch-project': (element) => this.switchProject(element),
      }),
      this.dependencies.browser.onResize(() => this.scheduleChartsDrawing()),
    ];
    void this.boot(elements);
    return () => {
      stops.forEach((stop) => stop());
      this.cancelFrame?.();
    };
  }

  private async boot(elements: StatsPageElements): Promise<void> {
    const { browser } = this.dependencies;
    browser.applyTextSize(this.dependencies.readTextSize.execute());
    const language = await this.dependencies.resolveReaderLanguage.execute();
    if (language !== null) browser.applyLanguage(language);
    this.renderLabels(elements);
    await this.renderProjects(elements);
    await this.renderReport(elements);
    browser.refreshIcons();
  }

  private renderLabels(elements: StatsPageElements): void {
    const labels = this.dependencies.headerPresenter.presentLabels();
    setHtmlIfChanged(elements.currentViewLabel, headerLabelView(labels.currentView));
    setHtmlIfChanged(elements.backLabel, headerLabelView(labels.back));
    setHtmlIfChanged(elements.recalculateLabel, headerLabelView(labels.recalculate));
    setHtmlIfChanged(elements.projectLabel, headerLabelView(labels.project));
  }

  private async renderProjects(elements: StatsPageElements): Promise<void> {
    const projects = await this.dependencies.loadProjects.execute();
    const options = this.dependencies.headerPresenter.present({
      projects,
      currentProjectPath: this.dependencies.projectPath,
    });
    setHtmlIfChanged(elements.projectSelect, projectOptionsView(options));
  }

  private async renderReport(elements: StatsPageElements): Promise<void> {
    const reading = await this.dependencies.loadReport.execute(this.dependencies.projectPath);
    setHtmlIfChanged(
      elements.content,
      statsContentView(this.dependencies.contentPresenter.present(reading)),
    );
    if (reading.kind !== 'loaded') return;
    this.report = reading.report;
    this.dependencies.browser.refreshIcons();
    this.scheduleChartsDrawing();
  }

  private scheduleChartsDrawing(): void {
    this.cancelFrame?.();
    this.cancelFrame = this.dependencies.browser.requestFrame(() => this.drawCharts(() => true));
  }

  private drawCharts(shouldDraw: (chart: StatsChartViewModel) => boolean): void {
    if (this.report === null) return;
    const { browser, chartsPresenter, chartScenePresenter } = this.dependencies;
    const charts = chartsPresenter.present({ report: this.report, developer: this.developer });
    for (const chart of charts.filter(shouldDraw)) {
      const canvas = browser.findCanvas(chart.canvasId);
      if (canvas === null) continue;
      paintChart(canvas, browser.pixelRatio(), (width) =>
        chartScenePresenter.present({ chart, width }),
      );
    }
  }

  /** Toggles the chips in place (no re-render, so the pressed chip keeps focus) and redraws the grade trend. */
  private selectDeveloper(elements: StatsPageElements, chip: ActionElement): void {
    const developer = chip.dataset.dev ?? ALL_DEVELOPERS;
    this.developer = developer;
    for (const element of elements.content.querySelectorAll('.stats-chip')) {
      const isActive = element.getAttribute('data-dev') === developer;
      element.classList.toggle('is-active', isActive);
      element.setAttribute('aria-pressed', String(isActive));
    }
    this.drawCharts((chart) => chart.kind === 'gradeTrend');
  }

  private switchProject(select: ActionElement): void {
    const projectPath = selectedValueOf(select);
    if (projectPath === null) return;
    this.dependencies.browser.navigateTo(statsPageLocationOf(projectPath));
  }

  private async recalculate(elements: StatsPageElements): Promise<void> {
    if (this.dependencies.projectPath === null) return;
    elements.recalculateButton.disabled = true;
    const outcome = await this.dependencies.recalculate.execute(this.dependencies.projectPath);
    if (outcome === 'started') {
      this.dependencies.scheduler.after(RELOAD_DELAY_AFTER_RECALCULATION_MILLISECONDS, () =>
        this.dependencies.browser.reload(),
      );
      return;
    }
    elements.recalculateButton.disabled = false;
  }
}
