import type { ProjectConfig } from '@/config/projectConfig.js';
import {
  parseReviewOrchestrationSettings,
  reviewModeOf,
} from '@/modules/claude-invocation/entities/roleSession/reviewOrchestration.js';
import { validateProjectConcurrencyCap } from '@/modules/cli-configuration/entities/projectConcurrencyCap/projectConcurrencyCap.valueObject.js';
import type { ProjectConfigGateway } from '@/modules/cli-configuration/entities/projectConfig/projectConfig.gateway.js';
import {
  DEFAULT_AI_PROVIDER,
  getAiProviderDescriptor,
  INVALID_AI_MODEL_ERROR,
  isAiProviderId,
  isModelValidForProvider,
  toLegacyClaudeModel,
  UNSUPPORTED_AI_PROVIDER_ERROR,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';
import type { Language } from '@/modules/shared-kernel/entities/language/language.schema.js';
import {
  type QualityGrade,
  qualityThresholdOf,
} from '@/modules/shared-kernel/entities/reviewVerdict/reviewVerdict.js';
import {
  ALLOWED_DORMANT_THRESHOLD_DAYS,
  isDormantThresholdDays,
} from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import {
  isValidReviewSlaHours,
  isValidReviewSlaWarningPercent,
  validateReviewSlaHours,
  validateReviewSlaWarningPercent,
} from '@/modules/tracking/entities/tracking/reviewSla.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export const EDITABLE_PROJECT_CONFIG_KEYS = [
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
  'review',
  'dormantThresholdDays',
  'reviewSlaHours',
  'reviewSlaWarningPercent',
] as const;

export const EXTERNAL_LINK_PATTERN = /^https:\/\/.+/;
const FORBIDDEN_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const QUALITY_THRESHOLD_INVALID_MESSAGE = 'qualityThreshold must be a grade from A to E';
const MAX_DIFF_LINES_INVALID_MESSAGE = 'maxDiffLines must be a positive integer';
const DORMANT_THRESHOLD_INVALID_MESSAGE = `dormantThresholdDays must be one of ${ALLOWED_DORMANT_THRESHOLD_DAYS.join(', ')}`;

const SUPPORTED_LANGUAGES: readonly Language[] = ['en', 'fr'];
const SUPPORTED_MODELS: readonly ProjectConfig['defaultModel'][] = ['haiku', 'sonnet', 'opus'];

export type ProjectConfigPatch = Partial<
  Pick<
    ProjectConfig,
    'language' | 'defaultModel' | 'reviewSkill' | 'reviewFollowupSkill' | 'externalLink'
  >
> & {
  provider?: unknown;
  model?: unknown;
  qualityThreshold?: QualityGrade | number | string | null;
  maxConcurrentReviews?: number | null;
  maxDiffLines?: number | null;
  review?: { mode: unknown };
  dormantThresholdDays?: number | null;
  reviewSlaHours?: number | null;
  reviewSlaWarningPercent?: number | null;
};

export interface UpdateProjectConfigInput {
  path: string;
  patch: ProjectConfigPatch;
}

export type UpdateProjectConfigResult =
  | { status: 'success'; config: ProjectConfig }
  | { status: 'invalid'; reason: string }
  | { status: 'not-found' }
  | { status: 'malformed' }
  | { status: 'io-error'; reason: string };

function validateExternalLink(value: string): { ok: true } | { ok: false; reason: string } {
  if (value === '') return { ok: true };
  if (value.startsWith('http://')) {
    return { ok: false, reason: 'Le lien doit être en HTTPS' };
  }
  if (FORBIDDEN_SCHEME_PATTERN.test(value) && !EXTERNAL_LINK_PATTERN.test(value)) {
    return { ok: false, reason: 'URL invalide' };
  }
  if (!EXTERNAL_LINK_PATTERN.test(value)) {
    return { ok: false, reason: 'URL invalide' };
  }
  return { ok: true };
}

function validateMaxDiffLines(value: number): { ok: true } | { ok: false; reason: string } {
  if (!Number.isInteger(value) || value < 1) {
    return { ok: false, reason: MAX_DIFF_LINES_INVALID_MESSAGE };
  }
  return { ok: true };
}

function validateReviewMode(mode: unknown): { ok: true } | { ok: false; reason: string } {
  try {
    parseReviewOrchestrationSettings({ mode });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

function pickWhitelisted(patch: ProjectConfigPatch): ProjectConfigPatch {
  const sanitized: ProjectConfigPatch = {};
  for (const key of EDITABLE_PROJECT_CONFIG_KEYS) {
    if (Object.prototype.hasOwnProperty.call(patch, key)) {
      const value = patch[key];
      if (value !== undefined) {
        Object.assign(sanitized, { [key]: value });
      }
    }
  }
  return sanitized;
}

const SUPPORTED_LANGUAGE_VALUES: readonly string[] = SUPPORTED_LANGUAGES;
const SUPPORTED_MODEL_VALUES: readonly string[] = SUPPORTED_MODELS;

function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && SUPPORTED_LANGUAGE_VALUES.includes(value);
}

function isSupportedModel(value: unknown): value is ProjectConfig['defaultModel'] {
  return typeof value === 'string' && SUPPORTED_MODEL_VALUES.includes(value);
}

function mergeConfig(current: ProjectConfig, patch: ProjectConfigPatch): ProjectConfig {
  let merged: ProjectConfig = { ...current };
  if (patch.language !== undefined && isSupportedLanguage(patch.language)) {
    merged.language = patch.language;
  }
  if (patch.defaultModel !== undefined && isSupportedModel(patch.defaultModel)) {
    merged.defaultModel = patch.defaultModel;
    if (patch.provider === undefined && patch.model === undefined) {
      merged.provider = merged.provider ?? DEFAULT_AI_PROVIDER;
      if (merged.provider === 'anthropic') {
        merged.model = patch.defaultModel;
      }
    }
  }
  if (patch.provider !== undefined || patch.model !== undefined) {
    const nextProvider: AiProviderId = isAiProviderId(patch.provider)
      ? patch.provider
      : (merged.provider ?? DEFAULT_AI_PROVIDER);
    const nextModel =
      typeof patch.model === 'string' && patch.model.trim().length > 0
        ? patch.model.trim()
        : getAiProviderDescriptor(nextProvider).defaultModel;
    merged.provider = nextProvider;
    merged.model = nextModel;
    merged.defaultModel = toLegacyClaudeModel(nextModel);
  }
  if (patch.reviewSkill !== undefined) {
    merged.reviewSkill = patch.reviewSkill;
  }
  if (patch.reviewFollowupSkill !== undefined) {
    merged.reviewFollowupSkill = patch.reviewFollowupSkill;
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'externalLink')) {
    if (patch.externalLink === undefined || patch.externalLink === '') {
      const { externalLink: _omitted, ...withoutLink } = merged;
      merged = withoutLink;
    } else {
      merged.externalLink = patch.externalLink;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qualityThreshold')) {
    if (patch.qualityThreshold === null || patch.qualityThreshold === undefined) {
      const { qualityThreshold: _omitted, ...withoutThreshold } = merged;
      merged = withoutThreshold;
    } else {
      const threshold = qualityThresholdOf(patch.qualityThreshold);
      if (threshold !== null) merged.qualityThreshold = threshold;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'maxConcurrentReviews')) {
    if (patch.maxConcurrentReviews === null || patch.maxConcurrentReviews === undefined) {
      const { maxConcurrentReviews: _omitted, ...withoutCap } = merged;
      merged = withoutCap;
    } else {
      merged.maxConcurrentReviews = patch.maxConcurrentReviews;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'maxDiffLines')) {
    if (patch.maxDiffLines === null || patch.maxDiffLines === undefined) {
      const { maxDiffLines: _omitted, ...withoutMaxDiffLines } = merged;
      merged = withoutMaxDiffLines;
    } else {
      merged.maxDiffLines = patch.maxDiffLines;
    }
  }
  if (patch.review !== undefined) {
    const requested = parseReviewOrchestrationSettings({ mode: patch.review.mode });
    if (reviewModeOf(merged.review ?? null) !== reviewModeOf(requested)) {
      merged.review = { ...(merged.review ?? requested), mode: requested.mode };
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'dormantThresholdDays')) {
    if (patch.dormantThresholdDays === null || patch.dormantThresholdDays === undefined) {
      const { dormantThresholdDays: _omitted, ...withoutDormantThreshold } = merged;
      merged = withoutDormantThreshold;
    } else if (isDormantThresholdDays(patch.dormantThresholdDays)) {
      merged.dormantThresholdDays = patch.dormantThresholdDays;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'reviewSlaHours')) {
    if (patch.reviewSlaHours === null || patch.reviewSlaHours === undefined) {
      const { reviewSlaHours: _omitted, ...withoutSlaHours } = merged;
      merged = withoutSlaHours;
    } else if (isValidReviewSlaHours(patch.reviewSlaHours)) {
      merged.reviewSlaHours = patch.reviewSlaHours;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'reviewSlaWarningPercent')) {
    if (patch.reviewSlaWarningPercent === null || patch.reviewSlaWarningPercent === undefined) {
      const { reviewSlaWarningPercent: _omitted, ...withoutSlaWarning } = merged;
      merged = withoutSlaWarning;
    } else if (isValidReviewSlaWarningPercent(patch.reviewSlaWarningPercent)) {
      merged.reviewSlaWarningPercent = patch.reviewSlaWarningPercent;
    }
  }
  return merged;
}

export class UpdateProjectConfigUseCase implements UseCase<
  UpdateProjectConfigInput,
  UpdateProjectConfigResult
> {
  constructor(
    private readonly gateway: ProjectConfigGateway,
    private readonly onUpdated?: (config: ProjectConfig) => void,
  ) {}

  execute(input: UpdateProjectConfigInput): UpdateProjectConfigResult {
    const sanitized = pickWhitelisted(input.patch);

    if (typeof sanitized.externalLink === 'string') {
      const linkValidation = validateExternalLink(sanitized.externalLink);
      if (!linkValidation.ok) {
        return { status: 'invalid', reason: linkValidation.reason };
      }
    }

    const rawThreshold = sanitized.qualityThreshold;
    if (
      rawThreshold !== undefined &&
      rawThreshold !== null &&
      qualityThresholdOf(rawThreshold) === null
    ) {
      return { status: 'invalid', reason: QUALITY_THRESHOLD_INVALID_MESSAGE };
    }

    if (Object.prototype.hasOwnProperty.call(sanitized, 'maxConcurrentReviews')) {
      const raw = sanitized.maxConcurrentReviews;
      if (raw !== null) {
        const capValidation = validateProjectConcurrencyCap(raw);
        if (!capValidation.ok) {
          return { status: 'invalid', reason: capValidation.reason };
        }
      }
    }

    if (typeof sanitized.maxDiffLines === 'number') {
      const maxDiffLinesValidation = validateMaxDiffLines(sanitized.maxDiffLines);
      if (!maxDiffLinesValidation.ok) {
        return { status: 'invalid', reason: maxDiffLinesValidation.reason };
      }
    }

    if (sanitized.review !== undefined) {
      const reviewModeValidation = validateReviewMode(sanitized.review.mode);
      if (!reviewModeValidation.ok) {
        return { status: 'invalid', reason: reviewModeValidation.reason };
      }
    }
    if (Object.prototype.hasOwnProperty.call(sanitized, 'dormantThresholdDays')) {
      const rawDormantThreshold = sanitized.dormantThresholdDays;
      if (rawDormantThreshold !== null && !isDormantThresholdDays(rawDormantThreshold)) {
        return { status: 'invalid', reason: DORMANT_THRESHOLD_INVALID_MESSAGE };
      }
    }
    if (Object.prototype.hasOwnProperty.call(sanitized, 'reviewSlaHours')) {
      const rawSlaHours = sanitized.reviewSlaHours;
      if (rawSlaHours !== null) {
        const slaHoursValidation = validateReviewSlaHours(rawSlaHours);
        if (!slaHoursValidation.ok) {
          return { status: 'invalid', reason: slaHoursValidation.reason };
        }
      }
    }
    if (Object.prototype.hasOwnProperty.call(sanitized, 'reviewSlaWarningPercent')) {
      const rawSlaWarningPercent = sanitized.reviewSlaWarningPercent;
      if (rawSlaWarningPercent !== null) {
        const slaWarningValidation = validateReviewSlaWarningPercent(rawSlaWarningPercent);
        if (!slaWarningValidation.ok) {
          return { status: 'invalid', reason: slaWarningValidation.reason };
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(sanitized, 'provider')) {
      if (!isAiProviderId(sanitized.provider)) {
        return { status: 'invalid', reason: UNSUPPORTED_AI_PROVIDER_ERROR };
      }
    }

    const readResult = this.gateway.read(input.path);
    if (readResult.status === 'not-found') {
      return { status: 'not-found' };
    }
    if (readResult.status === 'malformed') {
      return { status: 'malformed' };
    }

    if (
      Object.prototype.hasOwnProperty.call(sanitized, 'provider') ||
      Object.prototype.hasOwnProperty.call(sanitized, 'model')
    ) {
      const effectiveProvider: AiProviderId = isAiProviderId(sanitized.provider)
        ? sanitized.provider
        : (readResult.config.provider ?? DEFAULT_AI_PROVIDER);
      if (Object.prototype.hasOwnProperty.call(sanitized, 'model')) {
        if (
          typeof sanitized.model !== 'string' ||
          !isModelValidForProvider(effectiveProvider, sanitized.model)
        ) {
          return { status: 'invalid', reason: INVALID_AI_MODEL_ERROR };
        }
      }
    }

    const merged = mergeConfig(readResult.config, sanitized);

    const writeResult = this.gateway.write(input.path, merged);
    if (!writeResult.ok) {
      return { status: 'io-error', reason: writeResult.reason };
    }

    if (this.onUpdated) {
      this.onUpdated(merged);
    }

    return { status: 'success', config: merged };
  }
}
