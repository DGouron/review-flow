import { StatsContentPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsContent.presenter.js';
import type { StatsReportViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { statsContentView } from '@/frontend/modules/stats/interface-adapters/views/statsContent.view.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';

function reportViewModel(builder = new StatsReportBuilder()): StatsReportViewModel {
  const viewModel = new StatsContentPresenter(
    new DictionaryTranslator('en', [statsTranslations]),
  ).present({ kind: 'loaded', report: builder.build() });
  if (viewModel.kind !== 'report') throw new Error('expected a report view model');
  return viewModel;
}

function render(viewModel: StatsReportViewModel): string {
  return statsContentView(viewModel).toString();
}

describe('statsContentView', () => {
  it('renders a state message', () => {
    expect(statsContentView({ kind: 'message', text: 'Error <loading>' }).toString()).toBe(
      '<div class="stats-empty">Error &lt;loading&gt;</div>',
    );
  });

  it('titles the view, with the period line only when there is one', () => {
    const withPeriod = render({ ...reportViewModel(), period: 'Reviews from A to B' });

    expect(withPeriod).toContain('<h2 class="view-title">Project statistics</h2>');
    expect(withPeriod).toContain('<p class="view-header-subtitle">Reviews from A to B</p>');
    expect(render(reportViewModel())).not.toContain('view-header-subtitle');
  });

  it('renders each KPI with its trend badge', () => {
    const html = render(reportViewModel());

    expect(html).toContain('<article class="stats-kpi metric-ready">');
    expect(html).toContain(
      '<span class="stats-kpi-value">62%<span class="stats-trend is-good"><i data-lucide="trending-up" aria-hidden="true"></i><span class="sr-only">Rising on the last 5 reviews</span></span></span>',
    );
    expect(html).toContain('<span class="stats-kpi-value">7m</span>');
  });

  it('keeps every chart canvas the page draws, each described for assistive tech', () => {
    const html = render(reportViewModel());

    for (const [canvasId, label] of [
      ['stats-activity', 'Review Activity'],
      ['stats-score-trend', 'Grade Trend'],
      ['stats-reviews-per-month', 'Reviews per Month'],
    ]) {
      expect(html).toContain(
        `<div class="stats-chart"><canvas id="${canvasId}" class="stats-canvas" role="img" aria-label="${label}"></canvas></div>`,
      );
    }
  });

  it('renders the developer chips as delegated actions, never inline handlers', () => {
    const html = render(reportViewModel());

    expect(html).toContain(
      '<button type="button" class="stats-chip is-active" aria-pressed="true" data-dev="all" data-action="filter-score-trend">All</button>',
    );
    expect(html).toContain(
      '<button type="button" class="stats-chip" aria-pressed="false" data-dev="alice" data-action="filter-score-trend">alice</button>',
    );
    expect(html).not.toContain('onclick');
  });

  it('renders the grade, category and volume bars at their width', () => {
    const html = render(reportViewModel());

    expect(html).toContain('<div class="stats-grade-row is-A">');
    expect(html).toContain('<span class="stats-bar-fill" style="width:30%"></span>');
    expect(html).toContain('<div class="stats-category-row is-logic">');
    expect(html).toContain('<span class="stats-category-label">Logic</span>');
    expect(html).toContain('<span class="stats-ratio-add" style="width:80%"></span>');
    expect(html).toContain('<span class="sr-only">80% additions, 20% deletions</span>');
    expect(html).toContain('<span class="stats-volume-average">~3.1/MR</span>');
  });

  it('renders the empty category and insight messages', () => {
    const viewModel = render({
      ...reportViewModel(),
      categories: { kind: 'empty', message: 'No category data available' },
      insights: { kind: 'empty', message: 'No insight' },
    });

    expect(viewModel).toContain('<p class="stats-empty">No category data available</p>');
    expect(viewModel).toContain('<p class="stats-empty">No insight</p>');
  });

  it('renders the key insights in their own wide card', () => {
    const html = render(reportViewModel());

    expect(html).toContain('<section class="stats-card is-insights">');
    expect(html).toContain('<h4>Logic is the most common finding</h4>');
    expect(html).toContain('<p>20 findings across all reviews</p>');
  });

  it('escapes reviewer names and server texts', () => {
    const viewModel = reportViewModel();
    const html = render({
      ...viewModel,
      developerChips: [
        { value: '<img src=x>', label: '<img src=x>', cssClass: 'stats-chip', pressed: 'false' },
      ],
      kpis: [{ ...viewModel.kpis[0], value: '<b>1</b>' }],
    });

    expect(html).toContain('data-dev="&lt;img src=x&gt;"');
    expect(html).toContain('&lt;b&gt;1&lt;/b&gt;');
    expect(html).not.toContain('<img src=x>');
  });
});
