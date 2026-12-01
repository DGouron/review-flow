/**
 * Dashboard module — Blameless Team Intelligence view (SPEC-240).
 */

import { escapeHtml } from './html.js';
import { buildTeamViewModel } from './teamIntelligence.js';

export { buildTeamViewModel };

const TREND_ARROW = { rising: '↑', stable: '→', falling: '↓' };

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

function sectionHead(title, subtitle, asideHtml = '') {
  const subtitleHtml = subtitle
    ? `<p class="team-section-subtitle">${escapeHtml(subtitle)}</p>`
    : '';
  return `<div class="team-section-head"><div><h3>${escapeHtml(title)}</h3>${subtitleHtml}</div>${asideHtml}</div>`;
}

function renderPhaseCard(phase, index, t) {
  const bottleneck = phase.isPrimaryBottleneck ? ` (${t('teamIntel.cycle.bottleneck')})` : '';
  const title = `${index + 1}. ${t(`teamIntel.phase.${phase.key}`)}${bottleneck}`;
  return `<article class="team-phase is-${escapeHtml(phase.key)}${phase.isPrimaryBottleneck ? ' is-bottleneck' : ''}">
    <div class="team-phase-head"><span class="team-phase-title">${escapeHtml(title)}</span><span class="mono team-phase-value">${phase.averageHours}h · ${phase.sharePercent}%</span></div>
    <p>${escapeHtml(t(`teamIntel.phase.${phase.key}.hint`))}</p>
  </article>`;
}

function renderCycleTimeSection(model, t) {
  const cycle = model.cycleTime;
  if (!cycle || !cycle.hasEnoughData) {
    return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.cycle.title'))}">
  ${sectionHead(t('teamIntel.cycle.title'), null)}
  <p class="team-empty-line">${escapeHtml(t('teamIntel.cycle.empty'))}</p>
</section>`;
  }

  const segments = cycle.phases
    .map(
      (phase) =>
        `<div class="team-cycle-segment is-${escapeHtml(phase.key)}" style="width: ${phase.sharePercent}%"></div>`,
    )
    .join('');
  const jumpButton = `<button type="button" class="team-button is-primary" data-action="jump-sla-breach">${escapeHtml(t('teamIntel.cycle.jumpBreach', { count: model.slaBreachCount }))}</button>`;
  const heading = t('teamIntel.cycle.heading', {
    hours: cycle.totalAverageHours,
    target: cycle.slaTargetHours,
  });

  return `<section class="team-card team-cycle" aria-label="${escapeHtml(t('teamIntel.cycle.title'))}">
  ${sectionHead(heading, t('teamIntel.cycle.subtitle'), jumpButton)}
  <div class="team-cycle-bar">${segments}</div>
  <div class="team-phases">${cycle.phases.map((phase, index) => renderPhaseCard(phase, index, t)).join('')}</div>
</section>`;
}

function renderPatternActionButton(pattern, t) {
  const patternId = escapeHtml(pattern.id);
  if (pattern.applied) {
    return `<span class="team-button is-done">${escapeHtml(t('teamIntel.patterns.applied'))}</span>`;
  }
  if (pattern.preventiveAction.type === 'config-budget') {
    const lines = pattern.preventiveAction.suggestedMaxDiffLines;
    return `<button type="button" class="team-button" data-action="apply-budget-pattern" data-pattern-id="${patternId}" data-max-diff-lines="${lines}">${escapeHtml(t(pattern.preventiveAction.labelKey, { lines }))}</button>`;
  }
  return `<button type="button" class="team-button" data-action="open-pattern-modal" data-pattern-id="${patternId}">${escapeHtml(t(pattern.preventiveAction.labelKey))}</button>`;
}

function scopeButton(scope, className = 'team-scope') {
  return `<button type="button" class="${className}" data-action="jump-scope" data-scope="${escapeHtml(scope)}">${escapeHtml(scope)}</button>`;
}

function renderPatternCard(pattern, t) {
  const trendArrow = TREND_ARROW[pattern.trend] ?? '→';
  const firstScope = pattern.affectedScopes[0];
  const seePullRequests = firstScope
    ? `<button type="button" class="team-link" data-action="jump-scope" data-scope="${escapeHtml(firstScope)}">${escapeHtml(t('teamIntel.patterns.seePrs'))}</button>`
    : '';
  return `<article class="team-pattern${pattern.applied ? ' is-applied' : ''}">
  <div class="team-pattern-body">
    <div class="team-pattern-head"><span class="team-pattern-title">${escapeHtml(t(pattern.titleKey))}</span><span class="team-pill mono">${pattern.occurrences} · ${pattern.sharePercent}%</span></div>
    <p>${escapeHtml(t('teamIntel.patterns.impact', { rounds: pattern.averageExtraFixRounds }))}</p>
    <div class="team-pattern-scopes">${pattern.affectedScopes.map((scope) => scopeButton(scope)).join('')}<span class="team-trend mono trend-${escapeHtml(pattern.trend)}">${trendArrow} ${escapeHtml(t(`teamIntel.trend.${pattern.trend}`))}</span></div>
  </div>
  <div class="team-pattern-foot">${renderPatternActionButton(pattern, t)}${seePullRequests}</div>
</article>`;
}

function renderDefectPatternsSection(model, t) {
  if (model.defectPatterns.length === 0) {
    return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.patterns.title'))}">
  ${sectionHead(t('teamIntel.patterns.heading'), t('teamIntel.patterns.subtitle'))}
  <p class="team-empty-line">${escapeHtml(t('teamIntel.patterns.empty'))}</p>
</section>`;
  }
  const analysed = model.defectPatterns.reduce((sum, pattern) => sum + pattern.occurrences, 0);
  const count = `<span class="mono team-meta">${escapeHtml(t('teamIntel.patterns.analysed', { count: analysed }))}</span>`;
  return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.patterns.title'))}">
  ${sectionHead(t('teamIntel.patterns.heading'), t('teamIntel.patterns.subtitle'), count)}
  <div class="team-patterns">${model.defectPatterns.map((pattern) => renderPatternCard(pattern, t)).join('')}</div>
</section>`;
}

function renderSiloAction(silo, t) {
  const scope = escapeHtml(silo.scope);
  if (silo.hasActivePairing) {
    return `<button type="button" class="team-button is-done" data-action="toggle-co-reviewer" data-scope="${scope}" data-co-reviewer="" title="${escapeHtml(t('teamIntel.silos.unpairAction'))}">${escapeHtml(t('teamIntel.silos.pairedActive', { reviewer: silo.pairedCoReviewer }))}</button>`;
  }
  if (silo.suggestedCoReviewer) {
    return `<button type="button" class="team-button is-accent" data-action="toggle-co-reviewer" data-scope="${scope}" data-co-reviewer="${escapeHtml(silo.suggestedCoReviewer)}">${escapeHtml(t('teamIntel.silos.pairAction', { reviewer: silo.suggestedCoReviewer }))}</button>`;
  }
  return '';
}

function renderKnowledgeSilosSection(model, t) {
  const head = sectionHead(t('teamIntel.silos.title'), t('teamIntel.silos.subtitle'));
  if (model.knowledgeSilos.length === 0) {
    return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.silos.title'))}">${head}<p class="team-empty-line">${escapeHtml(t('teamIntel.silos.empty'))}</p></section>`;
  }
  const rows = model.knowledgeSilos
    .map((silo) => {
      const atRisk = !silo.hasActivePairing;
      return `<div class="team-silo${atRisk ? ' is-risk' : ''}">
  <div class="team-silo-info">
    <div class="team-silo-head">${scopeButton(silo.scope, 'team-silo-scope mono')}<span class="team-pill mono ${atRisk ? 'is-warn' : 'is-ok'}">${escapeHtml(t('teamIntel.silos.busFactor', { count: silo.hasActivePairing ? silo.busFactor + 1 : silo.busFactor }))}</span></div>
    <div class="team-silo-owner">${escapeHtml(t('teamIntel.silos.primary', { reviewer: silo.primaryReviewer, share: silo.primarySharePercent, count: silo.reviewCount }))}</div>
  </div>
  ${renderSiloAction(silo, t)}
</div>`;
    })
    .join('');
  return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.silos.title'))}">${head}<div class="team-silos">${rows}</div></section>`;
}

function renderDormantFoot(model, t) {
  if (model.dormantCount <= 0) return '';
  return `<div class="team-load-dormant">
  <span><strong>${escapeHtml(t('teamIntel.dormant.count', { count: model.dormantCount }))}</strong></span>
  <button type="button" class="team-button is-warn" data-action="jump-dormant-lane">${escapeHtml(t('teamIntel.dormant.jump'))}</button>
</div>`;
}

function renderReviewLoadSection(model, t) {
  const load = model.reviewLoad;
  const median =
    load && load.reviewers.length > 0
      ? `<span class="mono team-meta">${escapeHtml(t('teamIntel.load.median', { median: load.teamMedian }))}</span>`
      : '';
  const head = sectionHead(t('teamIntel.load.title'), t('teamIntel.load.subtitle'), median);
  if (!load || load.reviewers.length === 0) {
    return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.load.title'))}">${head}<p class="team-empty-line">${escapeHtml(t('teamIntel.load.empty'))}</p>${renderDormantFoot(model, t)}</section>`;
  }

  const maxReviews = Math.max(1, ...load.reviewers.map((entry) => entry.reviewsLast7Days));
  const bars = load.reviewers
    .map((entry) => {
      const width = Math.max(4, Math.round((entry.reviewsLast7Days / maxReviews) * 100));
      const count = t('teamIntel.load.count', { count: entry.reviewsLast7Days });
      const label = entry.isOverloaded ? `${count} · ${t('teamIntel.load.overloaded')}` : count;
      return `<div class="team-load-row">
  <div class="team-load-line mono"><span>@${escapeHtml(entry.username)}</span><span class="${entry.isOverloaded ? 'is-overloaded' : 'team-meta'}">${escapeHtml(label)}</span></div>
  <div class="team-load-track"><i class="${entry.isOverloaded ? 'is-overloaded' : ''}" style="width: ${width}%"></i></div>
</div>`;
    })
    .join('');

  return `<section class="team-card" aria-label="${escapeHtml(t('teamIntel.load.title'))}">${head}<div class="team-load">${bars}</div>${renderDormantFoot(model, t)}</section>`;
}

function initialsOf(name) {
  const parts = String(name)
    .split(/[._\s-]+/)
    .filter(Boolean);
  const letters =
    parts.length > 1 ? parts.slice(0, 2).map((part) => part[0]) : [String(name).slice(0, 2)];
  return letters.join('').toUpperCase();
}

function renderContributorCard(member, t) {
  const author = escapeHtml(member.name);
  const domainsHtml =
    member.activeDomains.length > 0
      ? member.activeDomains.map((scope) => scopeButton(scope, 'team-domain mono')).join('')
      : `<span class="team-meta">${escapeHtml(t('teamIntel.member.noDomains'))}</span>`;

  const waitingLaneButton = (count, lane) => {
    const tone = count > 0 && lane === 'dormant' ? ' is-warn' : '';
    return `<button type="button" class="team-chip mono${tone}" data-action="filter-member" data-author="${author}" data-lane="${lane}">${escapeHtml(t(`teamIntel.member.${lane}`, { count }))}</button>`;
  };
  const slaTone = member.waiting.slaBreach > 0 ? ' is-danger' : '';
  const slaButton = `<button type="button" class="team-chip mono${slaTone}" data-action="filter-member-sla" data-author="${author}">${escapeHtml(t('teamIntel.member.slaBreach', { count: member.waiting.slaBreach }))}</button>`;
  const flagged = member.isOverloaded || member.waiting.dormant >= 10;

  return `<article class="team-member${flagged ? ' is-flagged' : ''}">
  <div class="team-member-head">
    <div class="team-member-identity">
      <span class="team-avatar mono" aria-hidden="true">${escapeHtml(initialsOf(member.name))}</span>
      <div class="team-member-name">@${author}</div>
    </div>
    <span class="team-pill mono${member.isOverloaded ? ' is-warn' : ''}">${escapeHtml(t('teamIntel.member.load7d', { count: member.reviewsLast7Days }))}</span>
  </div>
  <div class="team-member-domains" aria-label="${escapeHtml(t('teamIntel.member.domains'))}"><span class="team-meta">${escapeHtml(t('teamIntel.member.domains'))} :</span>${domainsHtml}</div>
  <div class="team-member-waiting">
    ${waitingLaneButton(member.waiting.fix, 'fix')}
    ${waitingLaneButton(member.waiting.approve, 'approve')}
    ${slaButton}
    ${waitingLaneButton(member.waiting.dormant, 'dormant')}
  </div>
  <div class="team-member-support"><strong>${escapeHtml(t('teamIntel.member.supportLabel'))} :</strong> ${escapeHtml(t(member.supportSuggestion.key, member.supportSuggestion.params))}</div>
</article>`;
}

/**
 * @param {ReturnType<typeof buildTeamViewModel>} model
 * @param {Translate} t
 * @returns {string}
 */
export function renderTeamViewHtml(model, t) {
  if (model.isEmpty) {
    return `<div class="card team-empty">${escapeHtml(t('team.noData'))}</div>`;
  }

  const isFlow = model.activeTab !== 'support';
  const flowPanel = `<div id="team-panel-flow" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-flow"${isFlow ? '' : ' hidden'}>
  ${renderCycleTimeSection(model, t)}
  ${renderDefectPatternsSection(model, t)}
  <div class="team-split">
    ${renderKnowledgeSilosSection(model, t)}
    ${renderReviewLoadSection(model, t)}
  </div>
</div>`;

  const supportPanel = `<div id="team-panel-support" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-support"${isFlow ? ' hidden' : ''}>
  <div class="team-members">${model.members.map((member) => renderContributorCard(member, t)).join('')}</div>
</div>`;

  return `<div class="team-intel-toolbar">
  <div class="team-tabs" role="tablist" aria-label="${escapeHtml(t('teamIntel.tabs.label'))}">
    <button type="button" id="team-tab-flow" class="team-tab${isFlow ? ' active' : ''}" role="tab" aria-selected="${isFlow ? 'true' : 'false'}" aria-controls="team-panel-flow" data-action="switch-team-tab" data-team-tab="flow">${escapeHtml(t('teamIntel.tab.flow'))}</button>
    <button type="button" id="team-tab-support" class="team-tab${isFlow ? '' : ' active'}" role="tab" aria-selected="${isFlow ? 'false' : 'true'}" aria-controls="team-panel-support" data-action="switch-team-tab" data-team-tab="support">${escapeHtml(t('teamIntel.tab.support'))}</button>
  </div>
  <button type="button" class="view-header-button" data-action="export-action-plan">${escapeHtml(t('teamIntel.export'))}</button>
</div>
${flowPanel}
${supportPanel}`;
}
