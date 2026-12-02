import type {
  BriefViewModel,
  DetailAuthorViewModel,
  PanelActionViewModel,
  PullRequestDetailViewModel,
  SlaDetailViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/pullRequestDetail.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

/** Legacy `icon(name, className)`: a Lucide placeholder replaced by `icons.refresh()`. */
export function iconView(name: string, className = ''): SafeHtml {
  return html`<i data-lucide="${name}" class="${className}"></i>`;
}

function dataAttribute(name: string, value: string | number | null): SafeHtml | string {
  return value === null ? '' : html` data-${name}="${value}"`;
}

function authorView(author: DetailAuthorViewModel): SafeHtml {
  if (author.kind === 'unknown') {
    return html`<span class="meta-item tone-none">${author.label}</span>`;
  }
  return html`<span class="meta-item"><span class="avatar avatar-lg" aria-hidden="true">${author.initials}</span>${author.label}</span>`;
}

function metaView(detail: PullRequestDetailViewModel): SafeHtml {
  const scope = detail.scope ? html`<span class="chip chip-mono">${detail.scope}</span>` : '';
  const activity = detail.lastActivity
    ? html`<span class="meta-item">${detail.lastActivity}</span>`
    : '';
  const branches = detail.branches
    ? html`<span class="meta-item mono">${detail.branches}</span>`
    : '';
  const requestedBy = detail.requestedBy
    ? html`<span class="meta-item">${detail.requestedBy}</span>`
    : '';
  return html`<div class="queue-meta">${authorView(detail.author)}${scope}${activity}</div><div class="queue-meta">${branches}${requestedBy}</div>`;
}

function slaView(sla: SlaDetailViewModel | null): SafeHtml | string {
  if (sla === null) return '';
  return html`<div class="sla-detail-card sla-${sla.state}" data-sla-state="${sla.state}">
    <div class="sla-detail-head">
      <span class="sla-detail-title">${iconView(sla.iconName)}${sla.title}</span>
      <span class="sla-detail-badge mono">${sla.badge}</span>
    </div>
    <div class="sla-detail-bar" aria-hidden="true">
      <span class="sla-detail-bar-fill" style="width:${sla.fillPercent}%"></span>
      <span class="sla-detail-warn-marker" style="left:${sla.warningPercent}%"></span>
    </div>
    <div class="sla-detail-summary mono">${sla.summary}</div>
  </div>`;
}

function actionView(action: PanelActionViewModel): SafeHtml {
  if (action.kind === 'link') {
    return html`<a class="btn btn-ghost" href="${action.url}" target="_blank" rel="noopener noreferrer">${iconView('external-link')}${action.label}</a>`;
  }
  const icon = action.iconName === null ? '' : iconView(action.iconName);
  return html`<button type="button" class="${action.className}" data-action="${action.action}"${dataAttribute('mr-id', action.mrId)}${dataAttribute('job-id', action.jobId)}${dataAttribute('mr-number', action.mrNumber)}>${icon}${action.label}</button>`;
}

function autoFollowupView(detail: PullRequestDetailViewModel): SafeHtml | string {
  const toggle = detail.autoFollowup;
  if (toggle === null) return '';
  return html`<label class="toggle"><input type="checkbox" data-action="toggle-auto-followup" data-mr-id="${toggle.mrId}"${toggle.isChecked ? html` checked` : ''}> ${toggle.label}</label>`;
}

function listView(items: readonly string[]): SafeHtml {
  return html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>`;
}

function sectionView(label: string, content: SafeHtml, extraClass = ''): SafeHtml {
  return html`<div class="brief-section${extraClass}"><div class="brief-label">${label}</div>${content}</div>`;
}

/** The brief slot (legacy `renderBriefHtml`). */
export function briefView(brief: BriefViewModel): SafeHtml {
  switch (brief.kind) {
    case 'idle':
      return html`<div class="brief-ask"><button type="button" class="btn btn-ask btn-wide" data-action="explain">${iconView('circle-help')}${brief.label}</button><span class="brief-hint">${brief.hint}</span></div>`;
    case 'loading':
      return html`<div class="brief" aria-busy="true"><div class="brief-head">${brief.label}</div><div class="brief-skeleton" aria-hidden="true"><i style="width: 92%"></i><i style="width: 78%"></i><i style="width: 85%"></i><i style="width: 60%"></i></div></div>`;
    case 'error': {
      const detail = brief.detail
        ? html`<span class="brief-error-detail">${brief.detail}</span>`
        : '';
      return html`<div class="brief brief-error" role="alert"><div class="brief-section"><p>${brief.message}</p>${detail}</div><div class="brief-foot"><button type="button" class="btn btn-ask" data-action="explain">${brief.retryLabel}</button></div></div>`;
    }
    case 'ready': {
      const areas =
        brief.areas.length > 0
          ? html`<div class="brief-areas">${brief.areas.map((area) => html`<span class="chip chip-mono">${area}</span>`)}</div>`
          : '';
      return html`<div class="brief">
  <div class="brief-head">${brief.title}<span class="brief-engine mono">${brief.engine}</span><span class="brief-size mono">${brief.size}</span></div>
  ${sectionView(brief.whatLabel, html`<p>${brief.what}</p>`)}
  ${sectionView(brief.problemLabel, html`<p>${brief.problem}</p>`)}
  ${sectionView(brief.risksLabel, listView(brief.risks), ' brief-risks')}
  ${sectionView(brief.toCheckLabel, listView(brief.toCheck))}
  ${sectionView(brief.sizeLabel, html`<p class="mono">${brief.size}</p>${areas}`)}
  <div class="brief-foot"><button type="button" class="btn btn-ask" data-action="brief-dig">${brief.digLabel}</button><button type="button" class="btn btn-ghost" data-action="brief-copy">${brief.copyLabel}</button><button type="button" class="btn btn-ghost" data-action="brief-refresh">${brief.refreshLabel}</button></div>
</div>`;
    }
    default: {
      const exhaustive: never = brief;
      return exhaustive;
    }
  }
}

/** `#panel-pr` (legacy `renderPrDetailHtml` with its brief slot filled). */
export function pullRequestDetailView(detail: PullRequestDetailViewModel): SafeHtml {
  return html`<div class="panel-body">
  <div class="panel-head"><div class="panel-title"><span class="mr-number">${detail.reference}</span>${detail.subject}</div></div>
  ${metaView(detail)}
  ${slaView(detail.sla)}
  <div class="verdict-card">
    <span class="${detail.gradeClass}">${detail.gradeText}</span>
    <div><div class="verdict-title">${detail.verdictTitle}</div><div class="verdict-sub">${detail.passes}</div></div>
  </div>
  <div class="stats-grid">${detail.stats.map((stat) => html`<div class="stat"><div class="stat-label">${stat.label}</div><div class="stat-value mono">${stat.value}</div></div>`)}</div>
  <div class="panel-actions">${detail.actions.map(actionView)}</div>${autoFollowupView(detail)}
  <div class="next-step"><div class="next-step-label">${detail.nextLabel}</div><div class="next-step-value">${detail.nextText}</div></div>
  <div id="pr-brief-slot" class="pr-brief-slot">${briefView(detail.brief)}</div>
</div>`;
}
