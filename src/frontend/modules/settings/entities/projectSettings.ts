import {
  DEFAULT_DORMANT_THRESHOLD_DAYS,
  DORMANT_THRESHOLD_OPTIONS,
} from '@/frontend/modules/settings/entities/slaPolicy.js';
import type { AiProviderId } from '@/frontend/shared/aiProviderCatalog.js';
import {
  AI_PROVIDER_CATALOG,
  DEFAULT_AI_PROVIDER,
  parseAiProvider,
} from '@/frontend/shared/aiProviderCatalog.js';
import {
  DEFAULT_REVIEW_SLA_HOURS,
  DEFAULT_REVIEW_SLA_WARNING_PERCENT,
} from '@/frontend/shared/reviewSla/reviewSla.js';

export const DEFAULT_MAX_CONCURRENT_REVIEWS = 2;

export type ReviewMode = 'single' | 'orchestrated';

/** The editable settings of a project, as the dialog shows them (legacy `buildSettingsViewModel`). */
export type ProjectSettings = {
  readonly language: string;
  readonly defaultModel: string;
  readonly provider: AiProviderId;
  readonly model: string;
  readonly reviewSkill: string;
  readonly reviewFollowupSkill: string;
  readonly externalLink: string;
  readonly qualityThreshold: string;
  readonly maxConcurrentReviews: string;
  readonly maxDiffLines: string;
  readonly reviewMode: ReviewMode;
  readonly dormantThresholdDays: string;
  readonly reviewSlaHours: string;
  readonly reviewSlaWarningPercent: string;
};

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function numberText(value: unknown, fallback: string): string {
  return typeof value === 'number' ? String(value) : fallback;
}

function reviewModeOf(review: unknown): ReviewMode {
  if (typeof review !== 'object' || review === null || !('mode' in review)) return 'single';
  return review.mode === 'orchestrated' ? 'orchestrated' : 'single';
}

function dormantThresholdOf(value: unknown): string {
  const days = numberText(value, DEFAULT_DORMANT_THRESHOLD_DAYS);
  return DORMANT_THRESHOLD_OPTIONS.some((option) => option === days)
    ? days
    : DEFAULT_DORMANT_THRESHOLD_DAYS;
}

/** An unknown provider reads as Anthropic; a blank model as the default model, then the provider's. */
export function projectSettingsFrom(config: Readonly<Record<string, unknown>>): ProjectSettings {
  const provider = parseAiProvider(text(config.provider)) ?? DEFAULT_AI_PROVIDER;
  const configuredModel = text(config.model).trim();
  return {
    language: text(config.language),
    defaultModel: text(config.defaultModel),
    provider,
    model:
      configuredModel || text(config.defaultModel) || AI_PROVIDER_CATALOG[provider].defaultModel,
    reviewSkill: text(config.reviewSkill),
    reviewFollowupSkill: text(config.reviewFollowupSkill),
    externalLink: text(config.externalLink),
    qualityThreshold: text(config.qualityThreshold),
    maxConcurrentReviews: numberText(
      config.maxConcurrentReviews,
      String(DEFAULT_MAX_CONCURRENT_REVIEWS),
    ),
    maxDiffLines: numberText(config.maxDiffLines, ''),
    reviewMode: reviewModeOf(config.review),
    dormantThresholdDays: dormantThresholdOf(config.dormantThresholdDays),
    reviewSlaHours: numberText(config.reviewSlaHours, String(DEFAULT_REVIEW_SLA_HOURS)),
    reviewSlaWarningPercent: numberText(
      config.reviewSlaWarningPercent,
      String(DEFAULT_REVIEW_SLA_WARNING_PERCENT),
    ),
  };
}
