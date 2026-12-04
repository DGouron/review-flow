import type {
  StatsCategoriesViewModel,
  StatsContentViewModel,
  StatsDeveloperChipViewModel,
  StatsGradeBarViewModel,
  StatsInsightsViewModel,
  StatsKpiViewModel,
  StatsReportViewModel,
  StatsTrendBadgeViewModel,
  StatsVolumeViewModel,
} from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import { STATS_CANVAS_IDS } from '@/frontend/modules/stats/interface-adapters/viewModels/statsContent.viewModel.js';
import type { HtmlValue, SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function trendBadgeView(trend: StatsTrendBadgeViewModel | null): SafeHtml | null {
  if (trend === null) return null;
  return html`<span class="stats-trend ${trend.tone}"><i data-lucide="${trend.icon}" aria-hidden="true"></i><span class="sr-only">${trend.label}</span></span>`;
}

function kpiView(kpi: StatsKpiViewModel): SafeHtml {
  return html`
    <article class="stats-kpi metric-${kpi.modifier}">
      <span class="stats-kpi-label">${kpi.label}</span>
      <span class="stats-kpi-value">${kpi.value}${trendBadgeView(kpi.trend)}</span>
      <span class="stats-kpi-meta">${kpi.meta}</span>
    </article>`;
}

type CardParts = {
  readonly title: string;
  readonly head: HtmlValue;
  readonly body: HtmlValue;
  readonly cssClass?: string;
};

function cardView(card: CardParts): SafeHtml {
  return html`
    <section class="${card.cssClass ?? 'stats-card'}">
      <div class="stats-card-head">
        <h3>${card.title}</h3>
        ${card.head}
      </div>
      ${card.body}
    </section>`;
}

function cardMetaView(meta: string): SafeHtml {
  return html`<span class="stats-card-meta">${meta}</span>`;
}

function canvasView(canvasId: string, label: string): SafeHtml {
  return html`<div class="stats-chart"><canvas id="${canvasId}" class="stats-canvas" role="img" aria-label="${label}"></canvas></div>`;
}

function gradeBarsView(bars: readonly StatsGradeBarViewModel[]): SafeHtml {
  return html`<div class="stats-bars">${bars.map(
    (bar) => html`
      <div class="stats-grade-row is-${bar.grade}">
        <span class="stats-grade-badge">${bar.grade}</span>
        <span class="stats-bar"><span class="stats-bar-fill" style="width:${bar.widthPercent}%"></span></span>
        <span class="stats-bar-value">${bar.count}</span>
      </div>`,
  )}</div>`;
}

function categoriesView(categories: StatsCategoriesViewModel): SafeHtml {
  if (categories.kind === 'empty') return html`<p class="stats-empty">${categories.message}</p>`;
  return html`<div class="stats-bars">${categories.bars.map(
    (bar) => html`
      <div class="stats-category-row is-${bar.categoryKey}">
        <span class="stats-category-label">${bar.label}</span>
        <span class="stats-bar"><span class="stats-bar-fill" style="width:${bar.widthPercent}%"></span></span>
        <span class="stats-bar-value">${bar.count}</span>
      </div>`,
  )}</div>`;
}

function developerChipView(chip: StatsDeveloperChipViewModel): SafeHtml {
  return html`<button type="button" class="${chip.cssClass}" aria-pressed="${chip.pressed}" data-dev="${chip.value}" data-action="filter-score-trend">${chip.label}</button>`;
}

function developerFilterView(report: StatsReportViewModel): SafeHtml {
  return html`
    <div class="stats-chips" role="group" aria-label="${report.developerFilterLabel}">
      ${developerChipView(report.allDevelopersChip)}
      ${report.developerChips.map(developerChipView)}
    </div>`;
}

function ratioView(volume: StatsVolumeViewModel): SafeHtml {
  return html`
    <div class="stats-ratio" aria-hidden="true">
      <span class="stats-ratio-add" style="width:${volume.additionsPercent}%"></span>
      <span class="stats-ratio-del" style="width:${volume.deletionsPercent}%"></span>
    </div>
    <span class="sr-only">${volume.additionsPercent}% additions, ${volume.deletionsPercent}% deletions</span>`;
}

function volumeView(volume: StatsVolumeViewModel): SafeHtml {
  return html`
    <div class="stats-volume">${volume.rows.map(
      (row) => html`
      <div class="stats-volume-row is-${row.modifier}">
        <span class="stats-volume-label">${row.label}</span>
        <span class="stats-volume-value">${row.value}</span>
        <span class="stats-volume-average">${row.average}</span>
      </div>`,
    )}</div>
    ${ratioView(volume)}`;
}

function insightsView(insights: StatsInsightsViewModel): SafeHtml {
  if (insights.kind === 'empty') return html`<p class="stats-empty">${insights.message}</p>`;
  return html`<div class="stats-insights">${insights.cards.map(
    (card) => html`
        <article class="stats-insight">
          <h4>${card.title}</h4>
          <p>${card.body}</p>
        </article>`,
  )}</div>`;
}

function periodView(period: string | null): SafeHtml | null {
  if (period === null) return null;
  return html`<p class="view-header-subtitle">${period}</p>`;
}

function reportView(report: StatsReportViewModel): SafeHtml {
  return html`
    <div class="stats-view">
      <div class="view-header">
        <div class="view-header-text">
          <h2 class="view-title">${report.title}</h2>
          ${periodView(report.period)}
        </div>
      </div>
      <section class="stats-kpis">${report.kpis.map(kpiView)}</section>
      <div class="stats-grid">
        ${cardView({ title: report.reviewActivityTitle, head: cardMetaView(report.reviewActivityMeta), body: canvasView(STATS_CANVAS_IDS.reviewActivity, report.reviewActivityTitle) })}
        ${cardView({ title: report.gradeDistributionTitle, head: cardMetaView(report.gradeScale), body: gradeBarsView(report.gradeBars) })}
        ${cardView({ title: report.gradeTrendTitle, head: developerFilterView(report), body: canvasView(STATS_CANVAS_IDS.gradeTrend, report.gradeTrendTitle) })}
        ${cardView({ title: report.bugsByCategoryTitle, head: null, body: categoriesView(report.categories) })}
        ${cardView({ title: report.reviewsPerMonthTitle, head: null, body: canvasView(STATS_CANVAS_IDS.reviewsPerMonth, report.reviewsPerMonthTitle) })}
        ${cardView({ title: report.volumeTitle, head: null, body: volumeView(report.volume) })}
      </div>
      ${cardView({ title: report.keyInsightsTitle, head: null, body: insightsView(report.insights), cssClass: 'stats-card is-insights' })}
    </div>`;
}

export function statsContentView(viewModel: StatsContentViewModel): SafeHtml {
  if (viewModel.kind === 'message') return html`<div class="stats-empty">${viewModel.text}</div>`;
  return reportView(viewModel);
}
