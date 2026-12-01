/**
 * Dashboard module — standalone stats page humble object.
 * Pure functions that build the page markup from the /api/stats payload.
 * No DOM access, no fetch, no global state. Canvas charts are drawn by the
 * page glue (stats.html) after this markup is injected, using statsCharts.js.
 */

import { escapeHtml } from './html.js';
import { percentOf, renderCategoryBars, renderGradeBars } from './statsBars.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

const TREND_ICONS = { up: 'trending-up', down: 'trending-down' };

/**
 * @param {number | null | undefined} value
 * @returns {string}
 */
export function formatStatNumber(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  const sign = value < 0 ? '−' : '';
  const digits = String(Math.round(Math.abs(value)));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * @param {string | undefined} trend
 * @param {'up' | 'down'} goodDirection
 * @param {Translate} t
 * @returns {string}
 */
function renderTrend(trend, goodDirection, t) {
  if (trend !== 'up' && trend !== 'down') return '';
  const tone = trend === goodDirection ? 'is-good' : 'is-bad';
  return `<span class="stats-trend ${tone}"><i data-lucide="${TREND_ICONS[trend]}" aria-hidden="true"></i><span class="sr-only">${t(`stats.trend.${trend}`)}</span></span>`;
}

/**
 * @param {{ modifier: string, label: string, value: string, meta: string, trend?: string }} kpi
 * @returns {string}
 */
function renderKpi(kpi) {
  return `
    <article class="stats-kpi metric-${kpi.modifier}">
      <span class="stats-kpi-label">${kpi.label}</span>
      <span class="stats-kpi-value">${escapeHtml(kpi.value)}${kpi.trend ?? ''}</span>
      <span class="stats-kpi-meta">${escapeHtml(kpi.meta)}</span>
    </article>`;
}

/**
 * @param {Record<string, any>} summary
 * @param {Translate} t
 */
function volumeKpis(summary, t) {
  const added = formatStatNumber(summary.totalAdditions ?? 0);
  const deleted = formatStatNumber(summary.totalDeletions ?? 0);
  return [
    {
      modifier: 'reviews',
      label: t('stats.kpi.prsReviewed'),
      value: formatStatNumber(summary.totalReviews),
      meta: t('stats.kpiMeta.commits', { count: formatStatNumber(summary.totalCommits ?? 0) }),
    },
    {
      modifier: 'lines',
      label: t('stats.kpi.linesReviewed'),
      value: formatStatNumber(summary.totalLinesReviewed),
      meta: `+${added} / −${deleted}`,
    },
  ];
}

/**
 * @param {Record<string, any>} summary
 * @param {Translate} t
 */
function qualityKpis(summary, t) {
  const grades = summary.grades ?? {};
  const findings = { blocking: summary.totalBlocking ?? 0, warnings: summary.totalWarnings ?? 0 };
  return [
    {
      modifier: 'ready',
      label: t('stats.readyRate'),
      value: String(summary.readyRate ?? '—'),
      meta: t('stats.kpiMeta.gradedAOrB', { count: (grades.A ?? 0) + (grades.B ?? 0) }),
      trend: renderTrend(summary.trend?.readiness, 'up', t),
    },
    {
      modifier: 'bugs',
      label: t('stats.kpi.bugsCaught'),
      value: formatStatNumber(summary.bugsDetected),
      meta: t('stats.kpiMeta.findings', findings),
      trend: renderTrend(summary.trend?.blocking, 'down', t),
    },
    {
      modifier: 'duration',
      label: t('stats.averageTime'),
      value: String(summary.averageTime ?? '—'),
      meta: t('stats.kpiMeta.totalTime', { time: summary.totalTime ?? '—' }),
    },
  ];
}

/**
 * @param {{ title: string, meta?: string, body: string, modifier?: string, actions?: string }} card
 * @returns {string}
 */
function renderCard(card) {
  const meta = card.meta ? `<span class="stats-card-meta">${card.meta}</span>` : '';
  return `
    <section class="stats-card${card.modifier ? ` ${card.modifier}` : ''}">
      <div class="stats-card-head">
        <h3>${card.title}</h3>
        ${card.actions ?? meta}
      </div>
      ${card.body}
    </section>`;
}

/**
 * @param {string} id
 * @param {string} label
 * @returns {string}
 */
function renderCanvas(id, label) {
  return `<div class="stats-chart"><canvas id="${id}" class="stats-canvas" role="img" aria-label="${label}"></canvas></div>`;
}

/**
 * @param {string} value
 * @param {string} label
 * @param {boolean} isActive
 * @returns {string}
 */
function renderDevChip(value, label, isActive) {
  return `<button type="button" class="stats-chip${isActive ? ' is-active' : ''}" aria-pressed="${isActive}" data-dev="${escapeHtml(value)}" onclick="filterScoreTrend('${escapeHtml(value)}')">${label}</button>`;
}

/**
 * @param {Array<{ assignedBy?: string }>} reviews
 * @param {Translate} t
 * @returns {string}
 */
function renderDevFilter(reviews, t) {
  const developers = [
    ...new Set(reviews.map((review) => review.assignedBy).filter(Boolean)),
  ].toSorted();
  return `
    <div class="stats-chips" role="group" aria-label="${t('stats.filterByDev')}">
      ${renderDevChip('all', t('stats.allDevs'), true)}
      ${developers.map((developer) => renderDevChip(developer, escapeHtml(developer), false)).join('')}
    </div>`;
}

/**
 * @param {string | undefined} average
 * @returns {string}
 */
function perMergeRequest(average) {
  return average && average !== '-' ? `~${escapeHtml(average)}/MR` : '';
}

/**
 * @param {{ modifier: string, label: string, value: string, average?: string }} row
 * @returns {string}
 */
function renderVolumeRow(row) {
  return `
      <div class="stats-volume-row is-${row.modifier}">
        <span class="stats-volume-label">${row.label}</span>
        <span class="stats-volume-value">${row.value}</span>
        <span class="stats-volume-average">${row.average ?? ''}</span>
      </div>`;
}

/**
 * @param {number} additions
 * @param {number} deletions
 * @returns {string}
 */
function renderRatio(additions, deletions) {
  const additionsPercent = percentOf(additions, additions + deletions);
  const deletionsPercent = additions + deletions > 0 ? 100 - additionsPercent : 0;
  return `
    <div class="stats-ratio" aria-hidden="true">
      <span class="stats-ratio-add" style="width:${additionsPercent}%"></span>
      <span class="stats-ratio-del" style="width:${deletionsPercent}%"></span>
    </div>
    <span class="sr-only">${additionsPercent}% additions, ${deletionsPercent}% deletions</span>`;
}

/**
 * @param {Record<string, any>} summary
 * @param {Translate} t
 * @returns {string}
 */
function renderVolume(summary, t) {
  const additions = summary.totalAdditions ?? 0;
  const deletions = summary.totalDeletions ?? 0;
  const rows = [
    {
      modifier: 'commits',
      label: t('stats.commits'),
      value: formatStatNumber(summary.totalCommits ?? 0),
      average: perMergeRequest(summary.averageCommits),
    },
    {
      modifier: 'additions',
      label: t('stats.linesAdded'),
      value: `+${formatStatNumber(additions)}`,
      average: perMergeRequest(summary.averageAdditions),
    },
    {
      modifier: 'deletions',
      label: t('stats.linesDeleted'),
      value: `−${formatStatNumber(deletions)}`,
      average: perMergeRequest(summary.averageDeletions),
    },
    { modifier: 'net', label: t('stats.netLines'), value: formatStatNumber(additions - deletions) },
  ];
  return `
    <div class="stats-volume">${rows.map(renderVolumeRow).join('')}</div>
    ${renderRatio(additions, deletions)}`;
}

/**
 * @param {{ cards?: Array<{ title: string, body: string }> } | null | undefined} keyInsights
 * @param {Translate} t
 * @returns {string}
 */
function renderInsights(keyInsights, t) {
  const cards = keyInsights?.cards ?? [];
  if (cards.length === 0) return `<p class="stats-empty">${t('stats.noKeyInsights')}</p>`;
  return `
    <div class="stats-insights">
      ${cards
        .map(
          (card) => `
        <article class="stats-insight">
          <h4>${escapeHtml(card.title)}</h4>
          <p>${escapeHtml(card.body)}</p>
        </article>`,
        )
        .join('')}
    </div>`;
}

/**
 * Build the full inner markup of the standalone stats page.
 *
 * @param {{ summary: Record<string, any> | null, stats?: { reviews?: Array<object> }, bugsByCategory?: object | null, keyInsights?: object | null }} data
 * @param {Translate} t
 * @returns {string}
 */
export function renderStatsPageHtml(data, t) {
  const summary = data && data.summary;
  if (!summary) {
    return `<div class="stats-empty">${t('empty.statsNoData')}</div>`;
  }
  const reviews = (data.stats && data.stats.reviews) || [];
  const period = summary.period
    ? `<p class="view-header-subtitle">${escapeHtml(t('stats.period', { from: summary.period.from, to: summary.period.to, days: summary.period.days }))}</p>`
    : '';
  return `
    <div class="stats-view">
      <div class="view-header">
        <div class="view-header-text">
          <h2 class="view-title">${t('section.stats')}</h2>
          ${period}
        </div>
      </div>
      <section class="stats-kpis">${[...volumeKpis(summary, t), ...qualityKpis(summary, t)].map(renderKpi).join('')}</section>
      <div class="stats-grid">
        ${renderCard({ title: t('stats.reviewActivity'), meta: t('stats.reviewActivityMeta'), body: renderCanvas('stats-activity', t('stats.reviewActivity')) })}
        ${renderCard({ title: t('stats.scoreDistribution'), meta: t('stats.gradeScale'), body: renderGradeBars(summary.grades ?? {}) })}
        ${renderCard({ title: t('stats.scoreTrend'), actions: renderDevFilter(reviews, t), body: renderCanvas('stats-score-trend', t('stats.scoreTrend')) })}
        ${renderCard({ title: t('stats.bugsByCategory'), body: renderCategoryBars(data.bugsByCategory, t) })}
        ${renderCard({ title: t('stats.reviewsPerMonth'), body: renderCanvas('stats-reviews-per-month', t('stats.reviewsPerMonth')) })}
        ${renderCard({ title: t('stats.volume'), body: renderVolume(summary, t) })}
      </div>
      ${renderCard({ title: t('stats.keyInsights'), body: renderInsights(data.keyInsights, t), modifier: 'is-insights' })}
    </div>`;
}
