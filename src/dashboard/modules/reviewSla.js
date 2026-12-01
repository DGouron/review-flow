/**
 * Dashboard module — review SLA evaluation, formatting, sorting, and renderers (SPEC-237).
 * Pure functions, zero DOM access, zero global state.
 */

import { escapeHtml } from './html.js';
import { icon } from './icons.js';

export const DEFAULT_REVIEW_SLA_HOURS = 24;
export const MIN_REVIEW_SLA_HOURS = 4;
export const MAX_REVIEW_SLA_HOURS = 120;
export const DEFAULT_REVIEW_SLA_WARNING_PERCENT = 75;
export const MIN_REVIEW_SLA_WARNING_PERCENT = 50;
export const MAX_REVIEW_SLA_WARNING_PERCENT = 90;
export const DEFAULT_REVIEW_SLA_CONFIG = Object.freeze({
  targetHours: DEFAULT_REVIEW_SLA_HOURS,
  warningPercent: DEFAULT_REVIEW_SLA_WARNING_PERCENT,
});

export const REVIEW_SLA_TARGET_HOURS_ERROR = 'Le délai SLA doit être compris entre 4 et 120 heures';
export const REVIEW_SLA_WARNING_PERCENT_ERROR =
  "Le seuil d'alerte doit être compris entre 50 % et 90 %";

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/**
 * @typedef {'ok' | 'warn' | 'breach'} ReviewSlaState
 */

/**
 * @typedef {Object} ReviewSlaConfig
 * @property {number} targetHours
 * @property {number} warningPercent
 */

/**
 * @typedef {Object} ReviewSlaStatus
 * @property {ReviewSlaState} state
 * @property {number} elapsedMs
 * @property {number} elapsedHours
 * @property {number} overrunMs
 * @property {number} overrunHours
 * @property {number} ratio
 * @property {number} percent
 * @property {number} targetHours
 * @property {number} warningPercent
 */

/**
 * @param {{ targetHours?: unknown, warningPercent?: unknown } | null | undefined} config
 * @returns {ReviewSlaConfig}
 */
export function normalizeReviewSlaConfig(config) {
  const rawTarget = Number(config?.targetHours);
  const rawWarning = Number(config?.warningPercent);
  const targetHours =
    Number.isInteger(rawTarget) &&
    rawTarget >= MIN_REVIEW_SLA_HOURS &&
    rawTarget <= MAX_REVIEW_SLA_HOURS
      ? rawTarget
      : DEFAULT_REVIEW_SLA_HOURS;
  const warningPercent =
    Number.isInteger(rawWarning) &&
    rawWarning >= MIN_REVIEW_SLA_WARNING_PERCENT &&
    rawWarning <= MAX_REVIEW_SLA_WARNING_PERCENT
      ? rawWarning
      : DEFAULT_REVIEW_SLA_WARNING_PERCENT;
  return { targetHours, warningPercent };
}

/**
 * @param {{ lastActivityAt: string | null, nowMs: number, targetHours: number, warningPercent: number }} input
 * @returns {ReviewSlaStatus}
 */
export function evaluateRowSla(input) {
  const { targetHours, warningPercent } = normalizeReviewSlaConfig(input);
  const parsed =
    typeof input.lastActivityAt === 'string' ? Date.parse(input.lastActivityAt) : Number.NaN;
  const elapsedMs = Number.isNaN(parsed) ? 0 : Math.max(0, input.nowMs - parsed);
  const targetMs = targetHours * HOUR_MS;
  /** @type {ReviewSlaState} */
  const state =
    elapsedMs > targetMs ? 'breach' : elapsedMs * 100 >= targetMs * warningPercent ? 'warn' : 'ok';
  const overrunMs = state === 'breach' ? elapsedMs - targetMs : 0;
  const ratio = elapsedMs / targetMs;
  return {
    state,
    elapsedMs,
    elapsedHours: Math.floor(elapsedMs / HOUR_MS),
    overrunMs,
    overrunHours: state === 'breach' ? Math.floor(overrunMs / HOUR_MS) : 0,
    ratio,
    percent: Math.round(ratio * 100),
    targetHours,
    warningPercent,
  };
}

const DAY_HOURS = 24;
const MONTH_DAYS = 30;
const DAYS_SHOWING_HOURS = 4;
const DEFAULT_WAIT_UNITS = Object.freeze({ day: 'd', month: 'mo' });

/**
 * @typedef {{ day: string, month: string }} WaitUnits
 */

/**
 * @param {number} durationMs
 * @param {WaitUnits} [units]
 * @returns {string}
 */
export function formatSlaDuration(durationMs, units = DEFAULT_WAIT_UNITS) {
  const clamped = Math.max(0, Number.isFinite(durationMs) ? durationMs : 0);
  if (clamped < HOUR_MS) return `${Math.floor(clamped / MINUTE_MS)}m`;
  const hours = Math.floor(clamped / HOUR_MS);
  if (hours < DAY_HOURS) return `${hours}h`;
  const days = Math.floor(hours / DAY_HOURS);
  const remainingHours = hours % DAY_HOURS;
  if (days >= MONTH_DAYS) return `${Math.round(days / MONTH_DAYS)} ${units.month}`;
  if (remainingHours > 0 && days < DAYS_SHOWING_HOURS) {
    return `${days}${units.day} ${remainingHours}h`;
  }
  return `${days}${units.day}`;
}

/**
 * @param {number} overrunMs
 * @param {WaitUnits} [units]
 * @returns {string}
 */
export function formatSlaOverrun(overrunMs, units = DEFAULT_WAIT_UNITS) {
  const clamped = Math.max(0, Number.isFinite(overrunMs) ? overrunMs : 0);
  if (clamped < HOUR_MS) return `+${Math.max(1, Math.floor(clamped / MINUTE_MS))}m`;
  return `+${formatSlaDuration(clamped, units)}`;
}

/**
 * @param {(key: string) => string} t
 * @returns {WaitUnits}
 */
export function waitUnitsOf(t) {
  return { day: t('queue.age.dayUnit'), month: t('queue.age.monthUnit') };
}

/**
 * Sorts breached rows first by longest overrun descending, then remaining rows by highest ratio descending.
 *
 * @param {{ sla?: ReviewSlaStatus | null, idleDays?: number }} left
 * @param {{ sla?: ReviewSlaStatus | null, idleDays?: number }} right
 * @returns {number}
 */
export function compareBySlaUrgency(left, right) {
  const leftSla = left.sla ?? null;
  const rightSla = right.sla ?? null;
  const leftBreach = leftSla?.state === 'breach' ? 1 : 0;
  const rightBreach = rightSla?.state === 'breach' ? 1 : 0;
  if (leftBreach !== rightBreach) return rightBreach - leftBreach;
  if (leftBreach === 1 && leftSla && rightSla && rightSla.overrunMs !== leftSla.overrunMs) {
    return rightSla.overrunMs - leftSla.overrunMs;
  }
  const leftRatio = leftSla?.ratio ?? -1;
  const rightRatio = rightSla?.ratio ?? -1;
  if (rightRatio !== leftRatio) return rightRatio - leftRatio;
  return (right.idleDays ?? 0) - (left.idleDays ?? 0);
}

/**
 * @param {ReviewSlaState} state
 * @returns {string}
 */
function iconNameForState(state) {
  if (state === 'breach') return 'alert-circle';
  if (state === 'warn') return 'alert-triangle';
  return 'check-circle';
}

/**
 * @param {ReviewSlaStatus | null | undefined} sla
 * @param {(key: string, params?: Record<string, string | number>) => string} t
 * @returns {string}
 */
export function renderSlaCompactIndicator(sla, t) {
  if (!sla) return '';
  const units = waitUnitsOf(t);
  const elapsedLabel = formatSlaDuration(sla.elapsedMs, units);
  const label = sla.state === 'breach' ? formatSlaOverrun(sla.overrunMs, units) : elapsedLabel;
  const clampedWidth = Math.max(0, Math.min(100, sla.percent));
  const title = t('queue.sla.tooltip', {
    elapsed: elapsedLabel,
    target: `${sla.targetHours}h`,
    percent: sla.percent,
  });
  return `<span class="sla-indicator sla-${sla.state}" data-sla-state="${sla.state}" title="${escapeHtml(title)}">${icon(sla.state === 'breach' ? 'flame' : 'clock')}<span class="sla-indicator-label mono">${escapeHtml(label)}</span><span class="sla-bar" aria-hidden="true"><span class="sla-bar-fill" style="width:${clampedWidth}%"></span></span></span>`;
}

/**
 * @param {ReviewSlaStatus | null | undefined} sla
 * @param {(key: string, params?: Record<string, string | number>) => string} t
 * @returns {string}
 */
export function renderSlaDetailProgress(sla, t) {
  if (!sla) return '';
  const units = waitUnitsOf(t);
  const elapsed = formatSlaDuration(sla.elapsedMs, units);
  const overrun = formatSlaOverrun(sla.overrunMs, units);
  const target = `${sla.targetHours}h`;
  const clampedWidth = Math.max(0, Math.min(100, sla.percent));
  const statusBadge =
    sla.state === 'breach'
      ? t('panel.sla.breachBadge', { overrun })
      : sla.state === 'warn'
        ? t('panel.sla.warnBadge', { percent: sla.percent })
        : t('panel.sla.okBadge', { percent: sla.percent });
  const summary =
    sla.state === 'breach'
      ? t('panel.sla.breachSummary', { elapsed, target, overrun })
      : t('panel.sla.summary', { elapsed, target, percent: sla.percent });
  return `<div class="sla-detail-card sla-${sla.state}" data-sla-state="${sla.state}">
    <div class="sla-detail-head">
      <span class="sla-detail-title">${icon(iconNameForState(sla.state))}${escapeHtml(t('panel.sla.title', { target }))}</span>
      <span class="sla-detail-badge mono">${escapeHtml(statusBadge)}</span>
    </div>
    <div class="sla-detail-bar" aria-hidden="true">
      <span class="sla-detail-bar-fill" style="width:${clampedWidth}%"></span>
      <span class="sla-detail-warn-marker" style="left:${sla.warningPercent}%"></span>
    </div>
    <div class="sla-detail-summary mono">${escapeHtml(summary)}</div>
  </div>`;
}
