export const ALLOWED_DORMANT_THRESHOLD_DAYS = [14, 30, 45, 60] as const;

export type DormantThresholdDays = (typeof ALLOWED_DORMANT_THRESHOLD_DAYS)[number];

export const DEFAULT_DORMANT_THRESHOLD_DAYS: DormantThresholdDays = 30;

export const DORMANT_CONCENTRATION_THRESHOLD = 5;

export const DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE =
  'Impossible de fermer certaines pull requests sur la plateforme';

export function isDormantThresholdDays(value: unknown): value is DormantThresholdDays {
  return (
    typeof value === 'number' && ALLOWED_DORMANT_THRESHOLD_DAYS.some((allowed) => allowed === value)
  );
}

export function parseDormantThresholdDays(value: unknown): DormantThresholdDays {
  if (value === undefined || value === null) {
    return DEFAULT_DORMANT_THRESHOLD_DAYS;
  }
  if (!isDormantThresholdDays(value)) {
    throw new Error(
      `Invalid dormantThresholdDays: must be one of ${ALLOWED_DORMANT_THRESHOLD_DAYS.join(', ')}`,
    );
  }
  return value;
}
