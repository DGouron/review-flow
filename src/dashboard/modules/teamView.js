/**
 * Dashboard module — Blameless Team Intelligence view (SPEC-240).
 */

import { escapeHtml } from './html.js';
import { buildTeamViewModel } from './teamIntelligence.js';

export { buildTeamViewModel };

const TREND_ARROW = { rising: '↑', stable: '→', falling: '↓' };

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

function renderCycleTimeSection(model, t) {
  const cycle = model.cycleTime;
  if (!cycle || !cycle.hasEnoughData) {
    return `<section class="card cycle-time-card" aria-label="${escapeHtml(t('teamIntel.cycle.title'))}">
  <div class="view-header"><h2>${escapeHtml(t('teamIntel.cycle.title'))}</h2></div>
  <p class="cycle-time-empty">${escapeHtml(t('teamIntel.cycle.empty'))}</p>
</section>`;
  }

  const segments = cycle.phases
    .map(
      (phase) =>
        `<div class="cycle-phase-segment cycle-phase-${escapeHtml(phase.key)}${phase.isPrimaryBottleneck ? ' is-bottleneck' : ''}" style="width: ${Math.max(8, phase.sharePercent)}%"><span>${escapeHtml(t(`teamIntel.phase.${phase.key}`))}</span><strong class="mono">${phase.averageHours}h (${phase.sharePercent}%)</strong>${phase.isPrimaryBottleneck ? `<span class="bottleneck-badge">${escapeHtml(t('teamIntel.cycle.bottleneck'))}</span>` : ''}</div>`,
    )
    .join('');

  return `<section class="card cycle-time-card" aria-label="${escapeHtml(t('teamIntel.cycle.title'))}">
  <div class="view-header">
    <div>
      <h2>${escapeHtml(t('teamIntel.cycle.title'))}</h2>
      <p class="view-subtitle mono${cycle.exceedsSla ? ' sla-exceeded' : ''}">${escapeHtml(t('teamIntel.cycle.average', { hours: cycle.totalAverageHours, target: cycle.slaTargetHours }))}</p>
    </div>
    <button type="button" class="btn btn-ghost" data-action="jump-sla-breach">${escapeHtml(t('teamIntel.cycle.jumpBreach', { count: model.slaBreachCount }))}</button>
  </div>
  <div class="cycle-phase-bar">${segments}</div>
</section>`;
}

function renderDormantCallout(model, t) {
  if (model.dormantCount <= 0) return '';
  return `<div class="card team-dormant-callout">
  <span>${escapeHtml(t('teamIntel.dormant.callout', { count: model.dormantCount }))}</span>
  <button type="button" class="btn btn-ghost" data-action="jump-dormant-lane">${escapeHtml(t('teamIntel.dormant.jump'))}</button>
</div>`;
}

function renderPatternActionButton(pattern, t) {
  const patternId = escapeHtml(pattern.id);
  if (pattern.applied) {
    return `<span class="pattern-applied-badge">${escapeHtml(t('teamIntel.patterns.applied'))}</span>`;
  }
  if (pattern.preventiveAction.type === 'config-budget') {
    const lines = pattern.preventiveAction.suggestedMaxDiffLines;
    return `<button type="button" class="btn btn-primary" data-action="apply-budget-pattern" data-pattern-id="${patternId}" data-max-diff-lines="${lines}">${escapeHtml(t(pattern.preventiveAction.labelKey, { lines }))}</button>`;
  }
  return `<button type="button" class="btn btn-primary" data-action="open-pattern-modal" data-pattern-id="${patternId}">${escapeHtml(t(pattern.preventiveAction.labelKey))}</button>`;
}

function renderDefectPatternsSection(model, t) {
  if (model.defectPatterns.length === 0) {
    return `<section class="card defect-patterns-section" aria-label="${escapeHtml(t('teamIntel.patterns.title'))}">
  <div class="view-header"><h2>${escapeHtml(t('teamIntel.patterns.title'))}</h2></div>
  <p class="view-subtitle">${escapeHtml(t('teamIntel.patterns.empty'))}</p>
</section>`;
  }

  const cards = model.defectPatterns
    .map((pattern) => {
      const scopesHtml = pattern.affectedScopes
        .map(
          (scope) =>
            `<button type="button" class="chip chip-action" data-action="jump-scope" data-scope="${escapeHtml(scope)}">${escapeHtml(scope)}</button>`,
        )
        .join('');
      const trendArrow = TREND_ARROW[pattern.trend] ?? '→';
      return `<article class="defect-pattern-card">
  <div class="defect-pattern-head">
    <div>
      <h3>${escapeHtml(t(pattern.titleKey))}</h3>
      <div class="defect-pattern-meta">
        <span class="mono">${escapeHtml(t('teamIntel.patterns.occurrences', { count: pattern.occurrences, share: pattern.sharePercent }))}</span>
        <span class="trend trend-${escapeHtml(pattern.trend)}">${trendArrow} ${escapeHtml(t(`teamIntel.trend.${pattern.trend}`))}</span>
        <span class="mono">${escapeHtml(t('teamIntel.patterns.impact', { rounds: pattern.averageExtraFixRounds }))}</span>
      </div>
    </div>
    ${renderPatternActionButton(pattern, t)}
  </div>
  ${scopesHtml ? `<div class="defect-pattern-scopes">${scopesHtml}</div>` : ''}
</article>`;
    })
    .join('');

  return `<section class="card defect-patterns-section" aria-label="${escapeHtml(t('teamIntel.patterns.title'))}">
  <div class="view-header"><h2>${escapeHtml(t('teamIntel.patterns.title'))}</h2></div>
  <div class="defect-patterns-list">${cards}</div>
</section>`;
}

function renderKnowledgeSilosSection(model, t) {
  if (model.knowledgeSilos.length === 0) {
    return `<section class="card silos-section" aria-label="${escapeHtml(t('teamIntel.silos.title'))}">
  <div class="view-header"><h2>${escapeHtml(t('teamIntel.silos.title'))}</h2></div>
  <p class="view-subtitle">${escapeHtml(t('teamIntel.silos.empty'))}</p>
</section>`;
  }

  const cards = model.knowledgeSilos
    .map((silo) => {
      const scope = escapeHtml(silo.scope);
      const pairingControls = silo.hasActivePairing
        ? `<span class="silo-paired-badge">${escapeHtml(t('teamIntel.silos.pairedActive', { reviewer: silo.pairedCoReviewer }))}</span>
      <button type="button" class="btn btn-ghost" data-action="toggle-co-reviewer" data-scope="${scope}" data-co-reviewer="">${escapeHtml(t('teamIntel.silos.unpairAction'))}</button>`
        : silo.suggestedCoReviewer
          ? `<button type="button" class="btn btn-primary" data-action="toggle-co-reviewer" data-scope="${scope}" data-co-reviewer="${escapeHtml(silo.suggestedCoReviewer)}">${escapeHtml(t('teamIntel.silos.pairAction', { reviewer: silo.suggestedCoReviewer }))}</button>`
          : '';

      return `<article class="silo-card">
  <div class="silo-card-info">
    <div class="silo-card-head">
      <button type="button" class="chip chip-action" data-action="jump-scope" data-scope="${scope}">${scope}</button>
      <span class="chip chip-warn">${escapeHtml(t('teamIntel.silos.busFactor', { count: silo.busFactor }))}</span>
    </div>
    <p class="view-subtitle">${escapeHtml(t('teamIntel.silos.primary', { reviewer: silo.primaryReviewer, share: silo.primarySharePercent, count: silo.reviewCount }))}</p>
  </div>
  <div class="silo-card-actions">${pairingControls}</div>
</article>`;
    })
    .join('');

  return `<section class="card silos-section" aria-label="${escapeHtml(t('teamIntel.silos.title'))}">
  <div class="view-header"><h2>${escapeHtml(t('teamIntel.silos.title'))}</h2></div>
  <div class="silos-list">${cards}</div>
</section>`;
}

function renderReviewLoadSection(model, t) {
  const load = model.reviewLoad;
  if (!load || load.reviewers.length === 0) {
    return `<section class="card review-load-section" aria-label="${escapeHtml(t('teamIntel.load.title'))}">
  <div class="view-header"><h2>${escapeHtml(t('teamIntel.load.title'))}</h2></div>
  <p class="view-subtitle">${escapeHtml(t('teamIntel.load.empty'))}</p>
</section>`;
  }

  const maxReviews = Math.max(1, ...load.reviewers.map((entry) => entry.reviewsLast7Days));
  const bars = load.reviewers
    .map((entry) => {
      const width = Math.max(6, Math.round((entry.reviewsLast7Days / maxReviews) * 100));
      const overloadBadge = entry.isOverloaded
        ? `<span class="overload-pill">${escapeHtml(t('teamIntel.load.overloaded'))}</span>`
        : '';
      return `<div class="review-load-row">
  <span class="review-load-name">@${escapeHtml(entry.username)}${overloadBadge}</span>
  <div class="review-load-track"><i class="review-load-bar${entry.isOverloaded ? ' is-overloaded' : ''}" style="width: ${width}%"></i></div>
  <span class="review-load-count mono">${escapeHtml(t('teamIntel.load.count', { count: entry.reviewsLast7Days }))}</span>
</div>`;
    })
    .join('');

  return `<section class="card review-load-section" aria-label="${escapeHtml(t('teamIntel.load.title'))}">
  <div class="view-header">
    <h2>${escapeHtml(t('teamIntel.load.title'))}</h2>
    <span class="view-subtitle mono">${escapeHtml(t('teamIntel.load.median', { median: load.teamMedian }))}</span>
  </div>
  <div class="review-load-chart">${bars}</div>
</section>`;
}

function renderContributorCard(member, t) {
  const author = escapeHtml(member.name);
  const initials = escapeHtml(member.name.slice(0, 2).toUpperCase());
  const domainsHtml =
    member.activeDomains.length > 0
      ? member.activeDomains
          .map(
            (scope) =>
              `<button type="button" class="chip chip-action" data-action="jump-scope" data-scope="${escapeHtml(scope)}">${escapeHtml(scope)}</button>`,
          )
          .join('')
      : `<span class="view-subtitle">${escapeHtml(t('teamIntel.member.noDomains'))}</span>`;

  const overloadBadge = member.isOverloaded
    ? `<span class="overload-pill">${escapeHtml(t('teamIntel.load.overloaded'))}</span>`
    : '';

  const waitingLaneButton = (count, lane) =>
    `<button type="button" class="chip chip-action${count > 0 && lane !== 'approve' ? ' chip-warn' : ''}" data-action="filter-member" data-author="${author}" data-lane="${lane}">${escapeHtml(t(`teamIntel.member.${lane}`, { count }))}</button>`;

  const slaButton = `<button type="button" class="chip chip-action${member.waiting.slaBreach > 0 ? ' chip-warn' : ''}" data-action="filter-member-sla" data-author="${author}">${escapeHtml(t('teamIntel.member.slaBreach', { count: member.waiting.slaBreach }))}</button>`;

  return `<article class="contributor-card">
  <div class="contributor-head">
    <span class="avatar avatar-xl" aria-hidden="true">${initials}</span>
    <div>
      <div class="member-name">@${author} ${overloadBadge}</div>
      <div class="view-subtitle mono">${escapeHtml(t('teamIntel.member.load7d', { count: member.reviewsLast7Days }))}</div>
    </div>
  </div>
  <div class="contributor-domains" aria-label="${escapeHtml(t('teamIntel.member.domains'))}">${domainsHtml}</div>
  <div class="member-waiting">
    ${waitingLaneButton(member.waiting.fix, 'fix')}
    ${waitingLaneButton(member.waiting.approve, 'approve')}
    ${slaButton}
    ${waitingLaneButton(member.waiting.dormant, 'dormant')}
  </div>
  <div class="support-suggestion">
    <strong>${escapeHtml(t('teamIntel.member.supportLabel'))} :</strong>
    <span>${escapeHtml(t(member.supportSuggestion.key, member.supportSuggestion.params))}</span>
  </div>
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
  ${renderDormantCallout(model, t)}
  ${renderDefectPatternsSection(model, t)}
  <div class="team-intel-split">
    ${renderKnowledgeSilosSection(model, t)}
    ${renderReviewLoadSection(model, t)}
  </div>
</div>`;

  const supportPanel = `<div id="team-panel-support" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-support"${isFlow ? ' hidden' : ''}>
  <div class="member-grid-list">${model.members.map((member) => renderContributorCard(member, t)).join('')}</div>
</div>`;

  return `<div class="team-intel-toolbar">
  <div class="team-tabs" role="tablist" aria-label="${escapeHtml(t('teamIntel.tabs.label'))}">
    <button type="button" id="team-tab-flow" class="team-tab${isFlow ? ' active' : ''}" role="tab" aria-selected="${isFlow ? 'true' : 'false'}" aria-controls="team-panel-flow" data-action="switch-team-tab" data-team-tab="flow">${escapeHtml(t('teamIntel.tab.flow'))}</button>
    <button type="button" id="team-tab-support" class="team-tab${isFlow ? '' : ' active'}" role="tab" aria-selected="${isFlow ? 'false' : 'true'}" aria-controls="team-panel-support" data-action="switch-team-tab" data-team-tab="support">${escapeHtml(t('teamIntel.tab.support'))}</button>
  </div>
  <button type="button" class="btn btn-ghost" data-action="export-action-plan">${escapeHtml(t('teamIntel.export'))}</button>
</div>
${flowPanel}
${supportPanel}`;
}
