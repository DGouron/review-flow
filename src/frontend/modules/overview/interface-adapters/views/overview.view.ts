import type {
  OverviewActiveRowViewModel,
  OverviewExternalLinkViewModel,
  OverviewPanelViewModel,
  OverviewProjectCardViewModel,
  OverviewRecentRowViewModel,
  OverviewSparklineViewModel,
  OverviewViewModel,
} from '@/frontend/modules/overview/interface-adapters/viewModels/overview.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function panelView<Item>(
  section: string,
  panel: OverviewPanelViewModel<Item>,
  list: (items: readonly Item[]) => SafeHtml,
): SafeHtml {
  return html`<section class="overview-panel" data-section="${section}">
      <h2 class="overview-panel-title">${panel.title}</h2>
      ${panel.emptyMessage === null ? list(panel.items) : html`<div class="overview-empty">${panel.emptyMessage}</div>`}
    </section>`;
}

function activeRowView(row: OverviewActiveRowViewModel): SafeHtml {
  return html`<li class="overview-active-row" data-job-id="${row.jobId}">
      <span class="overview-status-dot" data-status="running"></span>
      <span class="overview-active-project">${row.projectName}</span>
      <a class="overview-active-mr" href="${row.mrHref}" target="_blank" rel="noopener">${row.mrLabel}</a>
      <span class="overview-active-elapsed">${row.elapsedLabel}</span>
    </li>`;
}

function sparklineView(sparkline: OverviewSparklineViewModel | null): SafeHtml | null {
  if (sparkline === null) return null;
  return html`<svg class="overview-sparkline" viewBox="${sparkline.viewBox}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="1.5" points="${sparkline.points}" /></svg>`;
}

function externalLinkView(link: OverviewExternalLinkViewModel | null): SafeHtml | null {
  if (link === null) return null;
  return html`<a class="project-card__external" href="${link.href}" target="_blank" rel="noopener noreferrer" aria-label="${link.label}" data-action="open-project-docs">↗</a>`;
}

function projectCardView(card: OverviewProjectCardViewModel): SafeHtml {
  return html`<button type="button" class="overview-project-card" data-action="open-project-card" data-project-path="${card.projectPath}">
      <div class="overview-project-card-header">
        <span class="overview-project-card-name">${card.projectName}</span>
        <span class="overview-project-card-platform" data-platform="${card.platform}">${card.platform}</span>
        ${externalLinkView(card.externalLink)}
      </div>
      <div class="overview-project-card-totals">
        <span class="overview-project-card-count">${card.countLabel}</span>
        <span class="overview-project-card-score">${card.readyRateLabel}</span>
      </div>
      <div class="overview-project-card-sparkline">${sparklineView(card.sparkline)}</div>
    </button>`;
}

function recentRowView(row: OverviewRecentRowViewModel): SafeHtml {
  return html`<li class="overview-recent-row" data-filename="${row.filename}">
      <span class="overview-recent-project">${row.projectName}</span>
      <span class="overview-recent-mr">${row.mrLabel}</span>
      <span class="overview-recent-title">${row.title}</span>
    </li>`;
}

export function overviewView(viewModel: OverviewViewModel): SafeHtml {
  return html`<div class="overview-grid">
      ${panelView('active', viewModel.active, (rows) => html`<ul class="overview-active-list">${rows.map(activeRowView)}</ul>`)}
      ${panelView('projects', viewModel.projects, (cards) => html`<div class="overview-project-card-grid">${cards.map(projectCardView)}</div>`)}
      ${panelView('recent', viewModel.recent, (rows) => html`<ul class="overview-recent-list">${rows.map(recentRowView)}</ul>`)}
    </div>`;
}
