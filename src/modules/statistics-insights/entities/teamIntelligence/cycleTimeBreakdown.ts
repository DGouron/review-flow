import {
  DEFAULT_SLA_TARGET_HOURS,
  MIN_COMPLETED_PRS_FOR_CYCLE_TIME,
  TEAM_INTELLIGENCE_WINDOW_DAYS,
  type CycleTimeBreakdown,
  type CycleTimePhase,
  type CycleTimePhaseKey,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const PHASE_ORDER: readonly CycleTimePhaseKey[] = [
  'firstReviewWait',
  'fixRounds',
  'finalApprovalWait',
];

interface PhaseDurationsHours {
  firstReviewWait: number;
  fixRounds: number;
  finalApprovalWait: number;
}

export interface CycleTimeCalculationInput {
  mrs: readonly TrackedMr[];
  slaTargetHours?: number;
  now: Date;
}

function parseTimestamp(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function completionTimestampMs(mr: TrackedMr): number | null {
  return parseTimestamp(mr.approvedAt) ?? parseTimestamp(mr.mergedAt);
}

function earliestReviewTimestampMs(mr: TrackedMr): number | null {
  const reviewTimes = mr.reviews
    .map((event) => parseTimestamp(event.timestamp))
    .filter((value): value is number => value !== null);
  if (reviewTimes.length > 0) {
    return Math.min(...reviewTimes);
  }
  return parseTimestamp(mr.lastReviewAt);
}

function phaseDurationsForMr(mr: TrackedMr, completedMs: number): PhaseDurationsHours | null {
  const createdMs = parseTimestamp(mr.createdAt);
  if (createdMs === null) return null;

  const lastReviewMs = parseTimestamp(mr.lastReviewAt) ?? completedMs;
  const firstReviewMs = earliestReviewTimestampMs(mr) ?? lastReviewMs;

  const boundedFirstMs = Math.max(createdMs, Math.min(firstReviewMs, completedMs));
  const boundedLastMs = Math.max(boundedFirstMs, Math.min(lastReviewMs, completedMs));

  return {
    firstReviewWait: Math.max(0, (boundedFirstMs - createdMs) / HOUR_MS),
    fixRounds: Math.max(0, (boundedLastMs - boundedFirstMs) / HOUR_MS),
    finalApprovalWait: Math.max(0, (completedMs - boundedLastMs) / HOUR_MS),
  };
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function pickPrimaryBottleneck(averages: Record<CycleTimePhaseKey, number>): CycleTimePhaseKey {
  let primary: CycleTimePhaseKey = PHASE_ORDER[0];
  for (const key of PHASE_ORDER) {
    if (averages[key] > averages[primary]) {
      primary = key;
    }
  }
  return primary;
}

export function computeCycleTimeBreakdown(input: CycleTimeCalculationInput): CycleTimeBreakdown {
  const nowMs = input.now.getTime();
  const windowStartMs = nowMs - TEAM_INTELLIGENCE_WINDOW_DAYS * DAY_MS;
  const slaTargetHours = input.slaTargetHours ?? DEFAULT_SLA_TARGET_HOURS;

  const samples: PhaseDurationsHours[] = [];
  for (const mr of input.mrs) {
    const completedMs = completionTimestampMs(mr);
    if (completedMs === null || completedMs < windowStartMs || completedMs > nowMs) continue;
    const durations = phaseDurationsForMr(mr, completedMs);
    if (durations !== null) samples.push(durations);
  }

  if (samples.length < MIN_COMPLETED_PRS_FOR_CYCLE_TIME) {
    return {
      windowDays: TEAM_INTELLIGENCE_WINDOW_DAYS,
      completedCount: samples.length,
      minRequiredCount: MIN_COMPLETED_PRS_FOR_CYCLE_TIME,
      hasEnoughData: false,
      slaTargetHours,
      totalAverageHours: 0,
      exceedsSla: false,
      primaryBottleneck: null,
      phases: [],
    };
  }

  const count = samples.length;
  const rawAverages: Record<CycleTimePhaseKey, number> = {
    firstReviewWait: samples.reduce((sum, item) => sum + item.firstReviewWait, 0) / count,
    fixRounds: samples.reduce((sum, item) => sum + item.fixRounds, 0) / count,
    finalApprovalWait: samples.reduce((sum, item) => sum + item.finalApprovalWait, 0) / count,
  };

  const totalRaw =
    rawAverages.firstReviewWait + rawAverages.fixRounds + rawAverages.finalApprovalWait;
  const primaryBottleneck = pickPrimaryBottleneck(rawAverages);
  const phases: CycleTimePhase[] = PHASE_ORDER.map((key) => ({
    key,
    averageHours: roundToTenth(rawAverages[key]),
    sharePercent: totalRaw > 0 ? Math.round((rawAverages[key] / totalRaw) * 100) : 0,
    isPrimaryBottleneck: key === primaryBottleneck,
  }));

  const totalAverageHours = roundToTenth(totalRaw);
  return {
    windowDays: TEAM_INTELLIGENCE_WINDOW_DAYS,
    completedCount: count,
    minRequiredCount: MIN_COMPLETED_PRS_FOR_CYCLE_TIME,
    hasEnoughData: true,
    slaTargetHours,
    totalAverageHours,
    exceedsSla: totalAverageHours > slaTargetHours,
    primaryBottleneck,
    phases,
  };
}
