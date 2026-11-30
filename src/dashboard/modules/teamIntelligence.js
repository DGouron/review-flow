/**
 * Dashboard module — Blameless Team Intelligence presenter & Markdown exporter (SPEC-240).
 */

import { escapeHtml } from './html.js';

export const TEAM_TABS = ['flow', 'support'];
export const DEFAULT_TEAM_TAB = 'flow';
const LANE_PRIORITY = ['fix', 'approve', 'dormant', 'review'];

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

function waitingForAuthor(username, queueRows) {
  const own = queueRows.filter((row) => row.author?.username === username);
  const countLane = (lane) => own.filter((row) => row.lane === lane).length;
  const slaBreach = own.filter(
    (row) => row.lane !== 'dormant' && row.lane !== 'parked' && row.sla?.state === 'breach',
  ).length;
  const waiting = {
    fix: countLane('fix'),
    approve: countLane('approve'),
    slaBreach,
    dormant: countLane('dormant'),
  };
  const firstLane = LANE_PRIORITY.find((lane) => countLane(lane) > 0) ?? 'approve';
  return { waiting, firstLane };
}

function buildSupportSuggestion(profile, waiting) {
  if (profile.isOverloaded) {
    return { key: 'teamIntel.support.overload', params: {} };
  }
  if (profile.primarySiloScope) {
    return { key: 'teamIntel.support.silo', params: { scope: profile.primarySiloScope } };
  }
  if (waiting.slaBreach > 0) {
    return { key: 'teamIntel.support.sla', params: { count: waiting.slaBreach } };
  }
  if (waiting.dormant > 0) {
    return { key: 'teamIntel.support.dormant', params: { count: waiting.dormant } };
  }
  if (profile.suggestedCoReviewerScope) {
    return {
      key: 'teamIntel.support.pairOffer',
      params: { scope: profile.suggestedCoReviewerScope },
    };
  }
  return { key: 'teamIntel.support.steady', params: {} };
}

function normalizeContributors(data) {
  if (Array.isArray(data.contributors)) {
    return data.contributors;
  }
  if (Array.isArray(data.developers)) {
    return data.developers
      .map((developer) => ({
        username: developer.developerName,
        activeDomains: [],
        reviewsLast7Days: 0,
        isOverloaded: false,
        primarySiloScope: null,
        suggestedCoReviewerScope: null,
      }))
      .sort((left, right) => left.username.localeCompare(right.username));
  }
  return [];
}

function isTeamIntelligencePayload(data) {
  return Boolean(data && typeof data === 'object' && 'cycleTime' in data);
}

/**
 * @param {Record<string, any> | null} data
 * @param {Array<{ lane: string, author?: { username: string } | null, sla?: { state?: string } | null }>} queueRows
 * @param {number} _nowMs
 * @param {{ activeTab?: string }} [options]
 */
export function buildTeamViewModel(data, queueRows = [], _nowMs = Date.now(), options = {}) {
  const activeTab = TEAM_TABS.includes(options.activeTab) ? options.activeTab : DEFAULT_TEAM_TAB;
  const rows = Array.isArray(queueRows) ? queueRows : [];

  if (!data || data.isEmpty === true) {
    return {
      isEmpty: true,
      activeTab,
      projectPath: null,
      totalReviews: 0,
      dormantCount: rows.filter((row) => row.lane === 'dormant').length,
      slaBreachCount: rows.filter(
        (row) => row.lane !== 'dormant' && row.lane !== 'parked' && row.sla?.state === 'breach',
      ).length,
      cycleTime: null,
      defectPatterns: [],
      knowledgeSilos: [],
      reviewLoad: { windowDays: 7, totalReviews: 0, teamMedian: 0, reviewers: [] },
      members: [],
    };
  }

  const rawContributors = normalizeContributors(data);
  const members = rawContributors.map((profile) => {
    const { waiting, firstLane } = waitingForAuthor(profile.username, rows);
    return {
      name: profile.username,
      activeDomains: Array.isArray(profile.activeDomains) ? profile.activeDomains : [],
      reviewsLast7Days: Number(profile.reviewsLast7Days) || 0,
      isOverloaded: profile.isOverloaded === true,
      primarySiloScope: profile.primarySiloScope ?? null,
      suggestedCoReviewerScope: profile.suggestedCoReviewerScope ?? null,
      waiting,
      firstLane,
      supportSuggestion: buildSupportSuggestion(profile, waiting),
    };
  });

  const cycleTime = isTeamIntelligencePayload(data)
    ? data.cycleTime
    : {
        windowDays: 30,
        completedCount: 0,
        minRequiredCount: 3,
        hasEnoughData: false,
        slaTargetHours: 24,
        totalAverageHours: 0,
        exceedsSla: false,
        primaryBottleneck: null,
        phases: [],
      };

  const dormantCount = rows.filter((row) => row.lane === 'dormant').length;
  const slaBreachCount = rows.filter(
    (row) => row.lane !== 'dormant' && row.lane !== 'parked' && row.sla?.state === 'breach',
  ).length;

  return {
    isEmpty: false,
    activeTab,
    projectPath: data.projectPath ?? null,
    totalReviews: Number(data.totalReviews ?? data.team?.totalReviewCount) || 0,
    dormantCount,
    slaBreachCount,
    cycleTime,
    defectPatterns: Array.isArray(data.defectPatterns) ? data.defectPatterns : [],
    knowledgeSilos: Array.isArray(data.knowledgeSilos) ? data.knowledgeSilos : [],
    reviewLoad: data.reviewLoad ?? { windowDays: 7, totalReviews: 0, teamMedian: 0, reviewers: [] },
    members,
  };
}

/**
 * @param {ReturnType<typeof buildTeamViewModel>} model
 * @param {Translate} t
 * @returns {string}
 */
export function buildTeamActionPlanMarkdown(model, t) {
  const lines = [`# ${t('teamIntel.export')}`, ''];
  if (model.projectPath) {
    lines.push(`- Project: \`${model.projectPath}\``);
  }
  lines.push('');

  lines.push(`## ${t('teamIntel.cycle.title')}`);
  if (!model.cycleTime || !model.cycleTime.hasEnoughData) {
    lines.push(t('teamIntel.cycle.empty'));
  } else {
    lines.push(
      t('teamIntel.cycle.average', {
        hours: model.cycleTime.totalAverageHours,
        target: model.cycleTime.slaTargetHours,
      }),
    );
    for (const phase of model.cycleTime.phases) {
      const marker = phase.isPrimaryBottleneck ? ` — **${t('teamIntel.cycle.bottleneck')}**` : '';
      lines.push(
        `- ${t(`teamIntel.phase.${phase.key}`)}: ${phase.averageHours}h (${phase.sharePercent}%)${marker}`,
      );
    }
  }
  lines.push('');

  lines.push(`## ${t('teamIntel.patterns.title')}`);
  if (model.defectPatterns.length === 0) {
    lines.push(t('teamIntel.patterns.empty'));
  } else {
    for (const pattern of model.defectPatterns) {
      const scopes =
        pattern.affectedScopes.length > 0 ? ` [${pattern.affectedScopes.join(', ')}]` : '';
      const actionLabel =
        pattern.preventiveAction.type === 'config-budget'
          ? t(pattern.preventiveAction.labelKey, {
              lines: pattern.preventiveAction.suggestedMaxDiffLines,
            })
          : t(pattern.preventiveAction.labelKey);
      const status = pattern.applied ? ` (${t('teamIntel.patterns.applied')})` : '';
      lines.push(
        `- **${t(pattern.titleKey)}** (${pattern.occurrences}, ${pattern.sharePercent}%)${scopes} → ${actionLabel}${status}`,
      );
    }
  }
  lines.push('');

  lines.push(`## ${t('teamIntel.silos.title')}`);
  if (model.knowledgeSilos.length === 0) {
    lines.push(t('teamIntel.silos.empty'));
  } else {
    for (const silo of model.knowledgeSilos) {
      const pairing = silo.hasActivePairing
        ? t('teamIntel.silos.pairedActive', { reviewer: silo.pairedCoReviewer })
        : silo.suggestedCoReviewer
          ? t('teamIntel.silos.pairAction', { reviewer: silo.suggestedCoReviewer })
          : '-';
      lines.push(
        `- \`${silo.scope}\` (${t('teamIntel.silos.busFactor', { count: silo.busFactor })}): @${silo.primaryReviewer} (${silo.primarySharePercent}%) — ${pairing}`,
      );
    }
  }
  lines.push('');

  lines.push(`## ${t('teamIntel.load.title')}`);
  const overloaded = model.reviewLoad.reviewers.filter((entry) => entry.isOverloaded);
  if (overloaded.length === 0) {
    lines.push(t('teamIntel.load.median', { median: model.reviewLoad.teamMedian }));
  } else {
    for (const entry of overloaded) {
      lines.push(
        `- @${entry.username}: ${entry.reviewsLast7Days} (${t('teamIntel.load.overloaded')})`,
      );
    }
  }

  if (model.dormantCount > 0) {
    lines.push('');
    lines.push(`## ${t('queue.lane.dormant')}`);
    lines.push(t('teamIntel.dormant.callout', { count: model.dormantCount }));
  }

  return `${lines.join('\n')}\n`;
}

/**
 * @param {Record<string, any>} pattern
 * @param {Translate} t
 * @returns {string}
 */
export function renderPreventiveActionModalHtml(pattern, t) {
  const action = pattern?.preventiveAction;
  if (!action || action.type !== 'snippet') return '';
  const targetPath = escapeHtml(action.targetRelativePath ?? '');
  const snippet = escapeHtml(action.snippet ?? '');
  const patternId = escapeHtml(pattern.id ?? '');

  return `<div class="pattern-modal-content" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('teamIntel.modal.title'))}">
  <div class="pattern-modal-header">
    <h3>${escapeHtml(t(pattern.titleKey))}</h3>
    <button type="button" class="btn btn-ghost" data-action="close-pattern-modal" aria-label="${escapeHtml(t('teamIntel.modal.close'))}">×</button>
  </div>
  <p class="pattern-modal-target mono">${escapeHtml(t('teamIntel.modal.target', { path: action.targetRelativePath }))}</p>
  <pre class="pattern-modal-snippet"><code>${snippet}</code></pre>
  <div class="pattern-modal-actions">
    <button type="button" class="btn btn-ghost" data-action="copy-pattern-snippet" data-pattern-id="${patternId}">${escapeHtml(t('teamIntel.modal.copy'))}</button>
    <button type="button" class="btn btn-primary" data-action="confirm-apply-pattern" data-pattern-id="${patternId}" data-target-path="${targetPath}">${escapeHtml(t('teamIntel.modal.apply'))}</button>
  </div>
</div>`;
}
