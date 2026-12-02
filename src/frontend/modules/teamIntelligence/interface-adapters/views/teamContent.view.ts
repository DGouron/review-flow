import type {
  CycleSectionViewModel,
  LoadSectionViewModel,
  MemberCardViewModel,
  MemberCounterViewModel,
  PatternActionViewModel,
  PatternCardViewModel,
  PatternsSectionViewModel,
  SectionHeadViewModel,
  SiloActionViewModel,
  SilosSectionViewModel,
  TeamBoardViewModel,
  TeamContentViewModel,
  TeamTabViewModel,
} from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamContent.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function unreachable(value: never): never {
  throw new Error(`Unhandled team view model: ${JSON.stringify(value)}`);
}

function sectionHead(head: SectionHeadViewModel, aside: SafeHtml | null = null): SafeHtml {
  const subtitle =
    head.subtitle === null ? '' : html`<p class="team-section-subtitle">${head.subtitle}</p>`;
  return html`<div class="team-section-head"><div><h3>${head.title}</h3>${subtitle}</div>${aside}</div>`;
}

function scopeButton(scope: string, className = 'team-scope'): SafeHtml {
  return html`<button type="button" class="${className}" data-action="jump-scope" data-scope="${scope}">${scope}</button>`;
}

function cycleSection(cycle: CycleSectionViewModel): SafeHtml {
  if (cycle.kind === 'insufficient') {
    return html`<section class="team-card" aria-label="${cycle.ariaLabel}">
  ${sectionHead(cycle.head)}
  <p class="team-empty-line">${cycle.emptyText}</p>
</section>`;
  }
  const jumpButton = html`<button type="button" class="team-button is-primary" data-action="jump-sla-breach">${cycle.jumpLabel}</button>`;
  return html`<section class="team-card team-cycle" aria-label="${cycle.ariaLabel}">
  ${sectionHead(cycle.head, jumpButton)}
  <div class="team-cycle-bar">${cycle.segments.map((segment) => html`<div class="${segment.className}" style="${segment.widthStyle}"></div>`)}</div>
  <div class="team-phases">${cycle.phases.map(
    (phase) => html`<article class="${phase.className}">
    <div class="team-phase-head"><span class="team-phase-title">${phase.title}</span><span class="mono team-phase-value">${phase.value}</span></div>
    <p>${phase.hint}</p>
  </article>`,
  )}</div>
</section>`;
}

function patternAction(action: PatternActionViewModel): SafeHtml {
  switch (action.kind) {
    case 'applied':
      return html`<span class="team-button is-done">${action.label}</span>`;
    case 'budget':
      return html`<button type="button" class="team-button" data-action="apply-budget-pattern" data-pattern-id="${action.patternId}" data-max-diff-lines="${action.maxDiffLines}">${action.label}</button>`;
    case 'preview':
      return html`<button type="button" class="team-button" data-action="open-pattern-modal" data-pattern-id="${action.patternId}">${action.label}</button>`;
    default:
      return unreachable(action);
  }
}

function patternCard(pattern: PatternCardViewModel): SafeHtml {
  const seePullRequests =
    pattern.seePullRequests === null
      ? ''
      : html`<button type="button" class="team-link" data-action="jump-scope" data-scope="${pattern.seePullRequests.scope}">${pattern.seePullRequests.label}</button>`;
  return html`<article class="${pattern.className}">
  <div class="team-pattern-body">
    <div class="team-pattern-head"><span class="team-pattern-title">${pattern.title}</span><span class="team-pill mono">${pattern.figures}</span></div>
    <p>${pattern.impact}</p>
    <div class="team-pattern-scopes">${pattern.scopes.map((scope) => scopeButton(scope))}<span class="${pattern.trendClassName}">${pattern.trendLabel}</span></div>
  </div>
  <div class="team-pattern-foot">${patternAction(pattern.action)}${seePullRequests}</div>
</article>`;
}

function patternsSection(patterns: PatternsSectionViewModel): SafeHtml {
  if (patterns.kind === 'empty') {
    return html`<section class="team-card" aria-label="${patterns.ariaLabel}">
  ${sectionHead(patterns.head)}
  <p class="team-empty-line">${patterns.emptyText}</p>
</section>`;
  }
  const count = html`<span class="mono team-meta">${patterns.analysedLabel}</span>`;
  return html`<section class="team-card" aria-label="${patterns.ariaLabel}">
  ${sectionHead(patterns.head, count)}
  <div class="team-patterns">${patterns.patterns.map(patternCard)}</div>
</section>`;
}

function siloAction(action: SiloActionViewModel): SafeHtml | string {
  switch (action.kind) {
    case 'unpair':
      return html`<button type="button" class="team-button is-done" data-action="toggle-co-reviewer" data-scope="${action.scope}" data-co-reviewer="" title="${action.title}">${action.label}</button>`;
    case 'pair':
      return html`<button type="button" class="team-button is-accent" data-action="toggle-co-reviewer" data-scope="${action.scope}" data-co-reviewer="${action.coReviewer}">${action.label}</button>`;
    case 'none':
      return '';
    default:
      return unreachable(action);
  }
}

function silosSection(silos: SilosSectionViewModel): SafeHtml {
  const head = sectionHead(silos.head);
  if (silos.kind === 'empty') {
    return html`<section class="team-card" aria-label="${silos.ariaLabel}">${head}<p class="team-empty-line">${silos.emptyText}</p></section>`;
  }
  const rows = silos.silos.map(
    (silo) => html`<div class="${silo.className}">
  <div class="team-silo-info">
    <div class="team-silo-head">${scopeButton(silo.scope, 'team-silo-scope mono')}<span class="${silo.busFactorClassName}">${silo.busFactorLabel}</span></div>
    <div class="team-silo-owner">${silo.ownerLabel}</div>
  </div>
  ${siloAction(silo.action)}
</div>`,
  );
  return html`<section class="team-card" aria-label="${silos.ariaLabel}">${head}<div class="team-silos">${rows}</div></section>`;
}

function loadSection(load: LoadSectionViewModel): SafeHtml {
  const median =
    load.medianLabel === null
      ? null
      : html`<span class="mono team-meta">${load.medianLabel}</span>`;
  const dormant =
    load.dormant === null
      ? ''
      : html`<div class="team-load-dormant">
  <span><strong>${load.dormant.countLabel}</strong></span>
  <button type="button" class="team-button is-warn" data-action="jump-dormant-lane">${load.dormant.jumpLabel}</button>
</div>`;
  const body =
    load.body.kind === 'empty'
      ? html`<p class="team-empty-line">${load.body.emptyText}</p>`
      : html`<div class="team-load">${load.body.bars.map(
          (bar) => html`<div class="team-load-row">
  <div class="team-load-line mono"><span>${bar.username}</span><span class="${bar.labelClassName}">${bar.label}</span></div>
  <div class="team-load-track"><i class="${bar.barClassName}" style="${bar.widthStyle}"></i></div>
</div>`,
        )}</div>`;
  return html`<section class="team-card" aria-label="${load.ariaLabel}">${sectionHead(load.head, median)}${body}${dormant}</section>`;
}

function memberCounter(author: string, counter: MemberCounterViewModel): SafeHtml {
  if (counter.kind === 'sla') {
    return html`<button type="button" class="${counter.className}" data-action="filter-member-sla" data-author="${author}">${counter.label}</button>`;
  }
  return html`<button type="button" class="${counter.className}" data-action="filter-member" data-author="${author}" data-lane="${counter.lane}">${counter.label}</button>`;
}

function memberCard(member: MemberCardViewModel): SafeHtml {
  const domains =
    member.domains.kind === 'scopes'
      ? member.domains.scopes.map((scope) => scopeButton(scope, 'team-domain mono'))
      : html`<span class="team-meta">${member.domains.label}</span>`;
  return html`<article class="${member.className}">
  <div class="team-member-head">
    <div class="team-member-identity">
      <span class="team-avatar mono" aria-hidden="true">${member.initials}</span>
      <div class="team-member-name">${member.handle}</div>
    </div>
    <span class="${member.loadClassName}">${member.loadLabel}</span>
  </div>
  <div class="team-member-domains" aria-label="${member.domainsLabel}"><span class="team-meta">${member.domainsLabel} :</span>${domains}</div>
  <div class="team-member-waiting">
    ${member.counters.map((counter) => memberCounter(member.author, counter))}
  </div>
  <div class="team-member-support"><strong>${member.supportLabel} :</strong> ${member.supportText}</div>
</article>`;
}

function teamTab(tab: TeamTabViewModel): SafeHtml {
  return html`<button type="button" id="${tab.id}" class="${tab.className}" role="tab" aria-selected="${tab.ariaSelected}" aria-controls="${tab.panelId}" data-action="switch-team-tab" data-team-tab="${tab.tab}">${tab.label}</button>`;
}

function board(viewModel: TeamBoardViewModel): SafeHtml {
  const flow = viewModel.flow;
  return html`<div class="team-intel-toolbar">
  <div class="team-tabs" role="tablist" aria-label="${viewModel.tabsLabel}">
    ${viewModel.tabs.map(teamTab)}
  </div>
  <button type="button" class="view-header-button" data-action="export-action-plan">${viewModel.exportLabel}</button>
</div>
<div id="team-panel-flow" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-flow"${viewModel.flowPanelHidden ? ' hidden' : ''}>
  ${cycleSection(flow.cycle)}
  ${patternsSection(flow.patterns)}
  <div class="team-split">
    ${silosSection(flow.silos)}
    ${loadSection(flow.load)}
  </div>
</div>
<div id="team-panel-support" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-support"${viewModel.supportPanelHidden ? ' hidden' : ''}>
  <div class="team-members">${viewModel.members.map(memberCard)}</div>
</div>`;
}

/** `#team-tab-content`: a placeholder or the two-tab team board. */
export function teamContentView(viewModel: TeamContentViewModel): SafeHtml {
  switch (viewModel.kind) {
    case 'initial':
      return html`<div class="empty-state" id="i18n-empty-team">${viewModel.text}</div>`;
    case 'loading':
      return html`<div class="card team-empty"><i data-lucide="loader-circle" class="spinning"></i> ${viewModel.text}</div>`;
    case 'failed':
      return html`<div class="empty-state">${viewModel.text}</div>`;
    case 'cleared':
      return html`<div class="card team-empty">${viewModel.text}</div>`;
    case 'board':
      return board(viewModel);
    default:
      return unreachable(viewModel);
  }
}
