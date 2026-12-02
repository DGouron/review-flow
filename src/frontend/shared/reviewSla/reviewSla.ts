/** Review SLA evaluation, durations and urgency order (legacy `reviewSla.js`, SPEC-237). */

export const DEFAULT_REVIEW_SLA_HOURS = 24;
export const MIN_REVIEW_SLA_HOURS = 4;
export const MAX_REVIEW_SLA_HOURS = 120;
export const DEFAULT_REVIEW_SLA_WARNING_PERCENT = 75;
export const MIN_REVIEW_SLA_WARNING_PERCENT = 50;
export const MAX_REVIEW_SLA_WARNING_PERCENT = 90;

export type ReviewSlaState = 'ok' | 'warn' | 'breach';

export type ReviewSlaConfig = {
  readonly targetHours: number;
  readonly warningPercent: number;
};

export const DEFAULT_REVIEW_SLA_CONFIG: ReviewSlaConfig = {
  targetHours: DEFAULT_REVIEW_SLA_HOURS,
  warningPercent: DEFAULT_REVIEW_SLA_WARNING_PERCENT,
};

export type ReviewSlaStatus = {
  readonly state: ReviewSlaState;
  readonly elapsedMilliseconds: number;
  readonly elapsedHours: number;
  readonly overrunMilliseconds: number;
  readonly overrunHours: number;
  readonly ratio: number;
  readonly percent: number;
  readonly targetHours: number;
  readonly warningPercent: number;
};

/** Localised duration units: `d` / `mo` in English, `j` / `mois` in French. */
export type WaitUnits = {
  readonly day: string;
  readonly month: string;
};

const HOUR_MILLISECONDS = 60 * 60 * 1000;
const MINUTE_MILLISECONDS = 60 * 1000;
const DAY_HOURS = 24;
const MONTH_DAYS = 30;
const DAYS_SHOWING_HOURS = 4;

function integerWithin(value: unknown, minimum: number, maximum: number): number | null {
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum && number <= maximum ? number : null;
}

/** Out-of-range or missing values fall back to 24 h and 75 %. */
export function normalizeReviewSlaConfig(
  config: { readonly targetHours?: unknown; readonly warningPercent?: unknown } | null,
): ReviewSlaConfig {
  return {
    targetHours:
      integerWithin(config?.targetHours, MIN_REVIEW_SLA_HOURS, MAX_REVIEW_SLA_HOURS) ??
      DEFAULT_REVIEW_SLA_HOURS,
    warningPercent:
      integerWithin(
        config?.warningPercent,
        MIN_REVIEW_SLA_WARNING_PERCENT,
        MAX_REVIEW_SLA_WARNING_PERCENT,
      ) ?? DEFAULT_REVIEW_SLA_WARNING_PERCENT,
  };
}

function stateOf(elapsed: number, target: number, warningPercent: number): ReviewSlaState {
  if (elapsed > target) return 'breach';
  return elapsed * 100 >= target * warningPercent ? 'warn' : 'ok';
}

/** An unknown or unparsable last activity counts as no elapsed time. */
export function evaluateReviewSla(
  lastActivityAt: string | null,
  nowMilliseconds: number,
  config: ReviewSlaConfig,
): ReviewSlaStatus {
  const { targetHours, warningPercent } = normalizeReviewSlaConfig(config);
  const parsed = lastActivityAt === null ? Number.NaN : Date.parse(lastActivityAt);
  const elapsedMilliseconds = Number.isNaN(parsed) ? 0 : Math.max(0, nowMilliseconds - parsed);
  const targetMilliseconds = targetHours * HOUR_MILLISECONDS;
  const state = stateOf(elapsedMilliseconds, targetMilliseconds, warningPercent);
  const overrunMilliseconds = state === 'breach' ? elapsedMilliseconds - targetMilliseconds : 0;
  const ratio = elapsedMilliseconds / targetMilliseconds;
  return {
    state,
    elapsedMilliseconds,
    elapsedHours: Math.floor(elapsedMilliseconds / HOUR_MILLISECONDS),
    overrunMilliseconds,
    overrunHours: state === 'breach' ? Math.floor(overrunMilliseconds / HOUR_MILLISECONDS) : 0,
    ratio,
    percent: Math.round(ratio * 100),
    targetHours,
    warningPercent,
  };
}

function clampedDuration(milliseconds: number): number {
  return Math.max(0, Number.isFinite(milliseconds) ? milliseconds : 0);
}

/** `42m`, `5h`, `2d 3h` (under 4 days), `12d`, `2 mo`. */
export function formatSlaDuration(milliseconds: number, units: WaitUnits): string {
  const clamped = clampedDuration(milliseconds);
  if (clamped < HOUR_MILLISECONDS) return `${Math.floor(clamped / MINUTE_MILLISECONDS)}m`;
  const hours = Math.floor(clamped / HOUR_MILLISECONDS);
  if (hours < DAY_HOURS) return `${hours}h`;
  const days = Math.floor(hours / DAY_HOURS);
  const remainingHours = hours % DAY_HOURS;
  if (days >= MONTH_DAYS) return `${Math.round(days / MONTH_DAYS)} ${units.month}`;
  if (remainingHours > 0 && days < DAYS_SHOWING_HOURS) {
    return `${days}${units.day} ${remainingHours}h`;
  }
  return `${days}${units.day}`;
}

/** A strict breach under one minute still reads `+1m`. */
export function formatSlaOverrun(milliseconds: number, units: WaitUnits): string {
  const clamped = clampedDuration(milliseconds);
  if (clamped < HOUR_MILLISECONDS) {
    return `+${Math.max(1, Math.floor(clamped / MINUTE_MILLISECONDS))}m`;
  }
  return `+${formatSlaDuration(clamped, units)}`;
}

export type SlaRankedItem = {
  readonly sla: ReviewSlaStatus | null;
  readonly idleDays: number;
};

/** Breaches first by longest overrun, then the highest ratio, then the longest idle. */
export function compareBySlaUrgency(left: SlaRankedItem, right: SlaRankedItem): number {
  const leftBreach = left.sla?.state === 'breach' ? 1 : 0;
  const rightBreach = right.sla?.state === 'breach' ? 1 : 0;
  if (leftBreach !== rightBreach) return rightBreach - leftBreach;
  if (
    leftBreach === 1 &&
    left.sla &&
    right.sla &&
    right.sla.overrunMilliseconds !== left.sla.overrunMilliseconds
  ) {
    return right.sla.overrunMilliseconds - left.sla.overrunMilliseconds;
  }
  const leftRatio = left.sla?.ratio ?? -1;
  const rightRatio = right.sla?.ratio ?? -1;
  if (rightRatio !== leftRatio) return rightRatio - leftRatio;
  return right.idleDays - left.idleDays;
}
