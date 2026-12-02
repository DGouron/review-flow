/** Mirrors the server bounds of the review SLA (`reviewSla.js`, `updateProjectConfig.usecase.ts`). */
export const MIN_REVIEW_SLA_HOURS = 4;
export const MAX_REVIEW_SLA_HOURS = 120;
export const DEFAULT_REVIEW_SLA_HOURS = 24;
export const MIN_REVIEW_SLA_WARNING_PERCENT = 50;
export const MAX_REVIEW_SLA_WARNING_PERCENT = 90;
export const DEFAULT_REVIEW_SLA_WARNING_PERCENT = 75;

export const SLA_PRESET_HOURS = ['12', '24', '48', '72', '120'] as const;
export const FIVE_DAYS_PRESET = '120';

export const DORMANT_THRESHOLD_OPTIONS = ['14', '30', '45', '60'] as const;
export const DEFAULT_DORMANT_THRESHOLD_DAYS = '30';

/** The amber warning fires once this many hours of the target have elapsed. */
export function warningHours(targetHours: number, warningPercent: number): number {
  return Math.round((targetHours * warningPercent) / 100);
}
