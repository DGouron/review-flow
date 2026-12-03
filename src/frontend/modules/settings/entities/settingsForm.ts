import {
  DEFAULT_DORMANT_THRESHOLD_DAYS,
  DORMANT_THRESHOLD_OPTIONS,
} from '@/frontend/modules/settings/entities/slaPolicy.js';
import { isModelValidForProvider, parseAiProvider } from '@/frontend/shared/aiProviderCatalog.js';
import {
  MAX_REVIEW_SLA_HOURS,
  MAX_REVIEW_SLA_WARNING_PERCENT,
  MIN_REVIEW_SLA_HOURS,
  MIN_REVIEW_SLA_WARNING_PERCENT,
} from '@/frontend/shared/reviewSla/reviewSla.js';

/** The fields of the settings form sent to the server (legacy `EDITABLE_KEYS`). */
export const EDITABLE_FIELDS = [
  'language',
  'defaultModel',
  'provider',
  'model',
  'reviewSkill',
  'reviewFollowupSkill',
  'externalLink',
  'qualityThreshold',
  'maxConcurrentReviews',
  'maxDiffLines',
  'reviewMode',
  'dormantThresholdDays',
  'reviewSlaHours',
  'reviewSlaWarningPercent',
] as const;

export type EditableField = (typeof EDITABLE_FIELDS)[number];

/** The typed values of the fields present in the form. */
export type SettingsFormValues = Readonly<Partial<Record<EditableField, string>>>;

export type SettingsFormProblem =
  | 'unsupportedProvider'
  | 'invalidModel'
  | 'externalLinkNotHttps'
  | 'externalLinkInvalid'
  | 'qualityThreshold'
  | 'maxConcurrentRequired'
  | 'maxConcurrentNotInteger'
  | 'maxConcurrentOutOfRange'
  | 'maxDiffLines'
  | 'dormantThreshold'
  | 'reviewSlaHours'
  | 'reviewSlaWarningPercent';

const QUALITY_GRADES = ['A', 'B', 'C', 'D', 'E'];
const WHOLE_NUMBER = /^-?\d+$/;

function providerProblem(values: SettingsFormValues): SettingsFormProblem | null {
  if (values.provider === undefined) return null;
  if (parseAiProvider(values.provider) === null) return 'unsupportedProvider';
  return isModelValidForProvider(values.provider, values.model ?? '') ? null : 'invalidModel';
}

function externalLinkProblem(link: string): SettingsFormProblem | null {
  if (link === '') return null;
  if (link.startsWith('http://')) return 'externalLinkNotHttps';
  return /^https:\/\/.+/.test(link) ? null : 'externalLinkInvalid';
}

function maxConcurrentProblem(value: string): SettingsFormProblem | null {
  if (value === '') return 'maxConcurrentRequired';
  if (!WHOLE_NUMBER.test(value)) return 'maxConcurrentNotInteger';
  const reviews = Number(value);
  return reviews < 1 || reviews > 10 ? 'maxConcurrentOutOfRange' : null;
}

function maxDiffLinesProblem(value: string): SettingsFormProblem | null {
  if (value === '') return null;
  return WHOLE_NUMBER.test(value) && Number(value) >= 1 ? null : 'maxDiffLines';
}

function withinBounds(value: string, minimum: number, maximum: number): boolean {
  const trimmed = value.trim();
  if (trimmed === '') return true;
  if (!WHOLE_NUMBER.test(trimmed)) return false;
  const parsed = Number(trimmed);
  return parsed >= minimum && parsed <= maximum;
}

/** The first problem in the legacy order; `null` when the form can be saved. Mirrors the server rules. */
export function settingsFormProblem(values: SettingsFormValues): SettingsFormProblem | null {
  const dormant = values.dormantThresholdDays ?? DEFAULT_DORMANT_THRESHOLD_DAYS;
  const checks: Array<() => SettingsFormProblem | null> = [
    () => providerProblem(values),
    () => externalLinkProblem(values.externalLink ?? ''),
    () => {
      const grade = values.qualityThreshold ?? '';
      return grade === '' || QUALITY_GRADES.includes(grade) ? null : 'qualityThreshold';
    },
    () => maxConcurrentProblem(values.maxConcurrentReviews ?? ''),
    () => maxDiffLinesProblem(values.maxDiffLines ?? ''),
    () => (DORMANT_THRESHOLD_OPTIONS.some((days) => days === dormant) ? null : 'dormantThreshold'),
    () =>
      withinBounds(values.reviewSlaHours ?? '', MIN_REVIEW_SLA_HOURS, MAX_REVIEW_SLA_HOURS)
        ? null
        : 'reviewSlaHours',
    () =>
      withinBounds(
        values.reviewSlaWarningPercent ?? '',
        MIN_REVIEW_SLA_WARNING_PERCENT,
        MAX_REVIEW_SLA_WARNING_PERCENT,
      )
        ? null
        : 'reviewSlaWarningPercent',
  ];
  for (const check of checks) {
    const problem = check();
    if (problem !== null) return problem;
  }
  return null;
}

function nullableNumber(value: string): number | null {
  return value === '' ? null : Number(value);
}

/** The `PATCH /api/project-config` body: text fields as typed, `review.mode`, numbers and nulls. */
export function projectConfigPatch(values: SettingsFormValues): Readonly<Record<string, unknown>> {
  const { reviewMode, ...textFields } = values;
  return {
    ...textFields,
    review: reviewMode === undefined ? {} : { mode: reviewMode },
    qualityThreshold: (values.qualityThreshold ?? '') === '' ? null : values.qualityThreshold,
    maxConcurrentReviews: Number(values.maxConcurrentReviews ?? ''),
    maxDiffLines: nullableNumber(values.maxDiffLines ?? ''),
    dormantThresholdDays: Number(values.dormantThresholdDays ?? DEFAULT_DORMANT_THRESHOLD_DAYS),
    reviewSlaHours: nullableNumber(values.reviewSlaHours ?? ''),
    reviewSlaWarningPercent: nullableNumber(values.reviewSlaWarningPercent ?? ''),
  };
}
