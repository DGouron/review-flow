import type {
  DegradedSectionViewModel,
  DegradedWorktreeViewModel,
  SweepStripViewModel,
  WorktreeCounterViewModel,
  WorktreeFactViewModel,
  WorktreeHeaderViewModel,
  WorktreePoolViewModel,
  WorktreeRowViewModel,
  WorktreeTableViewModel,
} from '@/frontend/modules/worktrees/interface-adapters/viewModels/worktreePool.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function headerView(header: WorktreeHeaderViewModel): SafeHtml {
  return html`<div class="view-header">
  <div class="view-header-text"><h2 id="i18n-view-worktrees">${header.title}</h2><p class="view-header-subtitle">${header.subtitle}</p></div>
  <div class="view-header-actions">
    <button type="button" class="${header.sweepClassName}" data-action="sweep"><span class="worktree-sweep-label">${header.sweepLabel}</span></button>
    <button type="button" class="${header.purgeClassName}" data-action="purge-reports">${header.purgeLabel}</button>
  </div>
</div>`;
}

function counterView(counter: WorktreeCounterViewModel): SafeHtml {
  return html`<div class="wt-counter"><div class="wt-counter-label">${counter.label}</div><div class="wt-counter-value mono worktree-metric-value" data-metric="${counter.metric}">${counter.value}</div></div>`;
}

function rowView(row: WorktreeRowViewModel): SafeHtml {
  return html`<tr class="worktree-row" data-status="${row.status}">
  <td class="cell-pr"><span class="mr-number mono">${row.mergeRequestLabel}</span><span class="${row.subjectClassName}">${row.subject}</span></td>
  <td><span class="${row.statusClassName}">${row.statusLabel}</span></td>
  <td class="mono">${row.size}</td>
  <td class="mono wt-muted">${row.writeAge}</td>
  <td class="mono wt-muted" title="${row.path}">${row.shortPath}</td>
</tr>`;
}

function tableView(table: WorktreeTableViewModel): SafeHtml {
  switch (table.kind) {
    case 'empty':
      return html`<section class="wt-table-card"><div class="queue-empty">${table.message}</div></section>`;
    case 'rows':
      return html`<section class="wt-table-card"><div class="table-scroll"><table class="wt-table"><thead><tr>${table.headers.map(
        (header) => html`<th scope="col">${header}</th>`,
      )}</tr></thead><tbody>${table.rows.map(rowView)}</tbody></table></div></section>`;
    default: {
      const exhaustive: never = table;
      return exhaustive;
    }
  }
}

function factView(fact: WorktreeFactViewModel): SafeHtml {
  return html`<span class="wt-fact"><span class="wt-muted">${fact.label}</span> ${fact.value}</span>`;
}

function sweepStripView(strip: SweepStripViewModel): SafeHtml {
  const healthy =
    strip.healthyLabel === null
      ? ''
      : html`<span class="wt-fact wt-healthy"><span class="dot dot-ok" aria-hidden="true"></span>${strip.healthyLabel}</span>`;
  return html`<div class="wt-sweep-strip" aria-label="${strip.ariaLabel}">
  ${strip.facts.map(factView)}
  ${healthy}
</div>`;
}

function degradedWorktreeView(worktree: DegradedWorktreeViewModel): SafeHtml {
  return html`<div class="degraded-row"><span class="dot dot-error" aria-hidden="true"></span><div class="degraded-text"><strong>${worktree.headline}</strong><span>${worktree.recommendedAction}</span></div><button type="button" class="${worktree.cleanupClassName}" data-action="force-cleanup" data-platform="${worktree.platform}" data-project-path="${worktree.projectPath}" data-mr-number="${worktree.mrNumber}">${worktree.cleanupLabel}</button></div>`;
}

function degradedView(degraded: DegradedSectionViewModel | null): SafeHtml | string {
  if (degraded === null) return '';
  return html`<section class="card degraded" aria-label="${degraded.title}"><div class="view-subtitle">${degraded.title}</div>${degraded.worktrees.map(degradedWorktreeView)}</section>`;
}

/** Legacy `renderWorktreeViewHtml`, rendered into `#worktree-section`. */
export function worktreePoolView(viewModel: WorktreePoolViewModel): SafeHtml {
  switch (viewModel.kind) {
    case 'error':
      return html`<div class="card queue-empty">${viewModel.message}</div>`;
    case 'pool':
      return html`${headerView(viewModel.header)}
<div class="wt-counters">${viewModel.counters.map(counterView)}</div>
${tableView(viewModel.table)}
${sweepStripView(viewModel.sweepStrip)}
${degradedView(viewModel.degraded)}`;
    default: {
      const exhaustive: never = viewModel;
      return exhaustive;
    }
  }
}
