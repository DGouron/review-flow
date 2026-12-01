import type { DormantThresholdDays } from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';

export const DEFAULT_REVIEW_SLA_HOURS = 24;
export const MIN_REVIEW_SLA_HOURS = 4;
export const MAX_REVIEW_SLA_HOURS = 120;

export const DEFAULT_REVIEW_SLA_WARNING_PERCENT = 75;
export const MIN_REVIEW_SLA_WARNING_PERCENT = 50;
export const MAX_REVIEW_SLA_WARNING_PERCENT = 90;

export const REVIEW_SLA_TARGET_HOURS_ERROR = 'Le délai SLA doit être compris entre 4 et 120 heures';
export const REVIEW_SLA_WARNING_PERCENT_ERROR =
  "Le seuil d'alerte doit être compris entre 50 % et 90 %";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const ACTIVE_SLA_STATES: ReadonlySet<TrackedMr['state']> = new Set([
  'pending-review',
  'pending-fix',
  'pending-approval',
]);

export interface ReviewSlaConfig {
  targetHours: number;
  warningPercent: number;
}

export const DEFAULT_REVIEW_SLA_CONFIG: ReviewSlaConfig = {
  targetHours: DEFAULT_REVIEW_SLA_HOURS,
  warningPercent: DEFAULT_REVIEW_SLA_WARNING_PERCENT,
};

export type ReviewSlaState = 'ok' | 'warn' | 'breach';

export interface ReviewSlaStatus {
  state: ReviewSlaState;
  elapsedMs: number;
  elapsedHours: number;
  overrunMs: number;
  overrunHours: number;
  ratio: number;
  percent: number;
  targetHours: number;
  warningPercent: number;
}

export interface ProjectSlaSummary {
  activeCount: number;
  breachCount: number;
  targetHours: number;
  warningPercent: number;
}

export type ValidationOutcome = { ok: true } | { ok: false; reason: string };

export interface ActivityTimestamps {
  createdAt: string;
  lastPushAt: string | null;
  lastReviewAt: string | null;
  approvedAt: string | null;
}

export function isValidReviewSlaHours(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_REVIEW_SLA_HOURS &&
    value <= MAX_REVIEW_SLA_HOURS
  );
}

export function isValidReviewSlaWarningPercent(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_REVIEW_SLA_WARNING_PERCENT &&
    value <= MAX_REVIEW_SLA_WARNING_PERCENT
  );
}

export function validateReviewSlaHours(value: unknown): ValidationOutcome {
  if (!isValidReviewSlaHours(value)) {
    return { ok: false, reason: REVIEW_SLA_TARGET_HOURS_ERROR };
  }
  return { ok: true };
}

export function validateReviewSlaWarningPercent(value: unknown): ValidationOutcome {
  if (!isValidReviewSlaWarningPercent(value)) {
    return { ok: false, reason: REVIEW_SLA_WARNING_PERCENT_ERROR };
  }
  return { ok: true };
}

export function parseReviewSlaHours(value: unknown): number {
  if (value === undefined || value === null) {
    return DEFAULT_REVIEW_SLA_HOURS;
  }
  if (!isValidReviewSlaHours(value)) {
    throw new Error(REVIEW_SLA_TARGET_HOURS_ERROR);
  }
  return value;
}

export function parseReviewSlaWarningPercent(value: unknown): number {
  if (value === undefined || value === null) {
    return DEFAULT_REVIEW_SLA_WARNING_PERCENT;
  }
  if (!isValidReviewSlaWarningPercent(value)) {
    throw new Error(REVIEW_SLA_WARNING_PERCENT_ERROR);
  }
  return value;
}

export function lastActivityTimestampOf(timestamps: ActivityTimestamps): string | null {
  const candidates = [
    timestamps.createdAt,
    timestamps.lastPushAt,
    timestamps.lastReviewAt,
    timestamps.approvedAt,
  ];
  let latestTimestamp: string | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const parsedMs = Date.parse(candidate);
    if (!Number.isNaN(parsedMs) && parsedMs > latestMs) {
      latestMs = parsedMs;
      latestTimestamp = candidate;
    }
  }
  return latestTimestamp;
}

export interface EvaluateReviewSlaInput {
  lastActivityAt: string | null;
  nowMs: number;
  targetHours: number;
  warningPercent: number;
}

export function evaluateReviewSla(input: EvaluateReviewSlaInput): ReviewSlaStatus {
  const parsedActivityMs =
    input.lastActivityAt === null ? Number.NaN : Date.parse(input.lastActivityAt);
  const elapsedMs = Number.isNaN(parsedActivityMs)
    ? 0
    : Math.max(0, input.nowMs - parsedActivityMs);
  const targetMs = input.targetHours * HOUR_MS;
  const state: ReviewSlaState =
    elapsedMs > targetMs
      ? 'breach'
      : elapsedMs * 100 >= targetMs * input.warningPercent
        ? 'warn'
        : 'ok';
  const overrunMs = state === 'breach' ? elapsedMs - targetMs : 0;
  const ratio = elapsedMs / targetMs;
  return {
    state,
    elapsedMs,
    elapsedHours: elapsedMs / HOUR_MS,
    overrunMs,
    overrunHours: overrunMs / HOUR_MS,
    ratio,
    percent: Math.round(ratio * 100),
    targetHours: input.targetHours,
    warningPercent: input.warningPercent,
  };
}

function idleDaysOf(lastActivityAt: string | null, nowMs: number): number {
  if (lastActivityAt === null) return 0;
  const parsedMs = Date.parse(lastActivityAt);
  if (Number.isNaN(parsedMs)) return 0;
  return Math.max(0, Math.floor((nowMs - parsedMs) / DAY_MS));
}

export interface SummarizeProjectSlaInput {
  mrs: readonly TrackedMr[];
  nowMs: number;
  sla: ReviewSlaConfig;
  dormantThresholdDays: DormantThresholdDays | number;
}

export function summarizeProjectSla(input: SummarizeProjectSlaInput): ProjectSlaSummary {
  let activeCount = 0;
  let breachCount = 0;

  for (const mergeRequest of input.mrs) {
    if (!ACTIVE_SLA_STATES.has(mergeRequest.state) || mergeRequest.parkedAt !== null) {
      continue;
    }
    const lastActivityAt = lastActivityTimestampOf(mergeRequest);
    if (idleDaysOf(lastActivityAt, input.nowMs) > input.dormantThresholdDays) {
      continue;
    }
    activeCount += 1;
    const status = evaluateReviewSla({
      lastActivityAt,
      nowMs: input.nowMs,
      targetHours: input.sla.targetHours,
      warningPercent: input.sla.warningPercent,
    });
    if (status.state === 'breach') {
      breachCount += 1;
    }
  }

  return {
    activeCount,
    breachCount,
    targetHours: input.sla.targetHours,
    warningPercent: input.sla.warningPercent,
  };
}
