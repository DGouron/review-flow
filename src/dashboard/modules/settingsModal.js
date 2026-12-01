/**
 * Dashboard module — Settings modal humble object (SPEC-179).
 *
 * Pure functions, no global state, no DOM access. Builds a viewmodel from a
 * ProjectConfig payload, renders the dialog form HTML, validates the
 * externalLink field client-side, and extracts a whitelisted patch payload
 * from a FormData-like object.
 *
 * Visual DNA: "Agentic OS" — see project_agentic_os_design_dna.md.
 */

import {
  AI_PROVIDER_CATALOG,
  AI_PROVIDER_IDS,
  DEFAULT_AI_PROVIDER,
  getProviderDescriptor,
  INVALID_AI_MODEL_ERROR,
  isModelValidForProvider,
  isSupportedProvider,
  UNSUPPORTED_AI_PROVIDER_ERROR,
} from './aiProviderCatalog.js';
import { escapeHtml } from './html.js';
import { t } from './i18n.js';
import {
  DEFAULT_REVIEW_SLA_HOURS,
  DEFAULT_REVIEW_SLA_WARNING_PERCENT,
  MAX_REVIEW_SLA_HOURS,
  MAX_REVIEW_SLA_WARNING_PERCENT,
  MIN_REVIEW_SLA_HOURS,
  MIN_REVIEW_SLA_WARNING_PERCENT,
  REVIEW_SLA_TARGET_HOURS_ERROR,
  REVIEW_SLA_WARNING_PERCENT_ERROR,
} from './reviewSla.js';

const EDITABLE_KEYS = [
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
];

const SUPPORTED_LANGUAGES = ['fr', 'en'];
const SUPPORTED_MODELS = ['haiku', 'sonnet', 'opus'];

const QUALITY_THRESHOLD_ERROR = 'Le seuil doit être une lettre de A à E';
const QUALITY_GRADES = ['A', 'B', 'C', 'D', 'E'];
const REVIEW_MODES = [
  { value: 'single', labelKey: 'settings.reviewModeSingle' },
  { value: 'orchestrated', labelKey: 'settings.reviewModeOrchestrated' },
];
const MAX_DIFF_LINES_ERROR = 'Le budget de lignes doit être un entier positif';
const DORMANT_THRESHOLD_OPTIONS = ['14', '30', '45', '60'];
const DEFAULT_DORMANT_THRESHOLD_DAYS = '30';
const DORMANT_THRESHOLD_ERROR = 'Le seuil doit être 14, 30, 45 ou 60 jours';

const PROJECT_CAP_REQUIRED_MESSAGE = 'La valeur est obligatoire';
const PROJECT_CAP_NOT_INTEGER_MESSAGE = 'La valeur doit être un nombre entier';
const PROJECT_CAP_OUT_OF_RANGE_MESSAGE = 'La valeur doit être comprise entre 1 et 10';
const DEFAULT_MAX_CONCURRENT_REVIEWS = 2;

/**
 * @typedef {Object} SettingsModalConfigInput
 * @property {'haiku' | 'sonnet' | 'opus'} defaultModel
 * @property {string} [provider]
 * @property {string} [model]
 * @property {string} reviewSkill
 * @property {string} reviewFollowupSkill
 * @property {'en' | 'fr'} language
 * @property {string} [externalLink]
 * @property {'A' | 'B' | 'C' | 'D' | 'E'} [qualityThreshold]
 * @property {number} [maxConcurrentReviews]
 * @property {number} [maxDiffLines]
 * @property {{ mode?: 'single' | 'orchestrated' | null }} [review]
 * @property {14 | 30 | 45 | 60} [dormantThresholdDays]
 * @property {number} [reviewSlaHours]
 * @property {number} [reviewSlaWarningPercent]
 * @property {boolean} [github]
 * @property {boolean} [gitlab]
 * @property {number} [retentionDays]
 */

/**
 * @typedef {Object} SettingsModalBuildInput
 * @property {SettingsModalConfigInput} config
 * @property {string} [projectName]
 */

/**
 * @typedef {Object} SettingsModalViewModel
 * @property {'en' | 'fr'} language
 * @property {'haiku' | 'sonnet' | 'opus'} defaultModel
 * @property {string} [provider]
 * @property {string} [model]
 * @property {string} reviewSkill
 * @property {string} reviewFollowupSkill
 * @property {string} externalLink
 * @property {string} qualityThreshold
 * @property {string} maxConcurrentReviews
 * @property {string} maxDiffLines
 * @property {'single' | 'orchestrated'} [reviewMode]
 * @property {string} [dormantThresholdDays]
 * @property {string} [reviewSlaHours]
 * @property {string} [reviewSlaWarningPercent]
 * @property {string} projectName
 */

/**
 * @param {SettingsModalBuildInput} input
 * @returns {SettingsModalViewModel}
 */
export function buildSettingsViewModel(input) {
  const config = input.config;
  const rawDormantThreshold =
    typeof config.dormantThresholdDays === 'number'
      ? String(config.dormantThresholdDays)
      : DEFAULT_DORMANT_THRESHOLD_DAYS;
  const resolvedProvider = isSupportedProvider(config.provider)
    ? config.provider
    : DEFAULT_AI_PROVIDER;
  const descriptor = getProviderDescriptor(resolvedProvider);
  const resolvedModel =
    typeof config.model === 'string' && config.model.trim().length > 0
      ? config.model.trim()
      : config.defaultModel || descriptor.defaultModel;
  return {
    language: config.language,
    defaultModel: config.defaultModel,
    provider: resolvedProvider,
    model: resolvedModel,
    reviewSkill: config.reviewSkill,
    reviewFollowupSkill: config.reviewFollowupSkill,
    externalLink: typeof config.externalLink === 'string' ? config.externalLink : '',
    qualityThreshold: typeof config.qualityThreshold === 'string' ? config.qualityThreshold : '',
    maxConcurrentReviews:
      typeof config.maxConcurrentReviews === 'number'
        ? String(config.maxConcurrentReviews)
        : String(DEFAULT_MAX_CONCURRENT_REVIEWS),
    maxDiffLines: typeof config.maxDiffLines === 'number' ? String(config.maxDiffLines) : '',
    reviewMode: config.review?.mode === 'orchestrated' ? 'orchestrated' : 'single',
    dormantThresholdDays: DORMANT_THRESHOLD_OPTIONS.includes(rawDormantThreshold)
      ? rawDormantThreshold
      : DEFAULT_DORMANT_THRESHOLD_DAYS,
    reviewSlaHours:
      typeof config.reviewSlaHours === 'number'
        ? String(config.reviewSlaHours)
        : String(DEFAULT_REVIEW_SLA_HOURS),
    reviewSlaWarningPercent:
      typeof config.reviewSlaWarningPercent === 'number'
        ? String(config.reviewSlaWarningPercent)
        : String(DEFAULT_REVIEW_SLA_WARNING_PERCENT),
    projectName:
      typeof input.projectName === 'string' && input.projectName.length > 0
        ? input.projectName
        : '—',
  };
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @returns {string}
 */
function renderLanguageRadios(viewModel) {
  return SUPPORTED_LANGUAGES.map((value) => {
    const checked = viewModel.language === value ? ' checked' : '';
    const label = value === 'fr' ? 'Français' : 'English';
    return `
        <label class="settings-modal__radio">
          <input type="radio" name="language" value="${escapeHtml(value)}"${checked} />
          <span>${escapeHtml(label)}</span>
        </label>
      `.trim();
  }).join('');
}

/**
 * @param {string} provider
 * @param {string | null} [selectedModel]
 * @returns {string}
 */
export function renderModelOptionsForProvider(provider, selectedModel = null) {
  const descriptor = getProviderDescriptor(provider) ?? AI_PROVIDER_CATALOG[DEFAULT_AI_PROVIDER];
  const options = descriptor.models.includes(selectedModel)
    ? descriptor.models
    : selectedModel && descriptor.acceptedModels.includes(selectedModel)
      ? [selectedModel, ...descriptor.models]
      : descriptor.models;
  const active =
    selectedModel && options.includes(selectedModel) ? selectedModel : descriptor.defaultModel;
  return options
    .map((value) => {
      const selected = active === value ? ' selected' : '';
      return `<option value="${escapeHtml(value)}"${selected}>${escapeHtml(value)}</option>`;
    })
    .join('');
}

function renderProviderOptions(selectedProvider) {
  return AI_PROVIDER_IDS.map((id) => {
    const descriptor = AI_PROVIDER_CATALOG[id];
    const selected = selectedProvider === id ? ' selected' : '';
    return `<option value="${escapeHtml(id)}"${selected}>${escapeHtml(descriptor.displayName)}</option>`;
  }).join('');
}

export function validateProvider(value) {
  if (isSupportedProvider(value)) return { ok: true };
  return { ok: false, message: UNSUPPORTED_AI_PROVIDER_ERROR };
}

export function validateModelForProvider(provider, model) {
  if (isModelValidForProvider(provider, model)) return { ok: true };
  return { ok: false, message: INVALID_AI_MODEL_ERROR };
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @returns {string}
 */
function renderModelOptions(viewModel) {
  return SUPPORTED_MODELS.map((value) => {
    const selected = viewModel.defaultModel === value ? ' selected' : '';
    return `<option value="${escapeHtml(value)}"${selected}>${escapeHtml(value)}</option>`;
  }).join('');
}

/**
 * Renders the UI language selector (changes the dashboard interface language,
 * distinct from the project language used for Claude prompts).
 * @returns {string}
 */
function renderUiLanguageSelect() {
  return `
    <label class="settings-modal__field">
      <span class="settings-modal__label">${escapeHtml(t('settings.uiLanguage'))}</span>
      <select id="settings-modal-ui-language" class="settings-modal__select" onchange="changeLanguage(this.value)">
        <option value="en">English</option>
        <option value="fr">Français</option>
      </select>
    </label>
  `.trim();
}

/**
 * Review settings shared by every project: they used to sit in the header.
 *
 * @param {{ model: string, triggerMode: string, reviewTimeout: { minutes: number, min: number, max: number } }} settings
 * @returns {string}
 */
export function renderGlobalSettingsHtml(settings) {
  const option = (value, labelKey, current) =>
    `<option value="${escapeHtml(value)}"${value === current ? ' selected' : ''}>${escapeHtml(t(labelKey))}</option>`;
  const timeout = settings.reviewTimeout;
  return `
    <fieldset class="settings-modal__field settings-modal__global">
      <legend class="settings-modal__legend">${escapeHtml(t('settings.global.title'))}</legend>
      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.global.model'))}</span>
        <select id="model-select" class="settings-modal__select">${option('opus', 'model.opus', settings.model)}${option('sonnet', 'model.sonnet', settings.model)}</select>
      </label>
      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.global.trigger'))}</span>
        <select id="trigger-mode-select" class="settings-modal__select">${option('full-auto', 'triggerMode.fullAuto', settings.triggerMode)}${option('semi-auto', 'triggerMode.semiAuto', settings.triggerMode)}</select>
      </label>
      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.global.timeout'))}</span>
        <input id="review-timeout-input" class="settings-modal__input" type="number" step="5" value="${escapeHtml(String(timeout.minutes))}" min="${escapeHtml(String(timeout.min))}" max="${escapeHtml(String(timeout.max))}" />
      </label>
      ${renderUiLanguageSelect()}
    </fieldset>
  `.trim();
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @returns {string}
 */
export function renderSettingsModalHtml(viewModel) {
  return `
    <form class="settings-modal__form" method="dialog">
      <h2 class="settings-modal__title" id="settings-modal-title">${escapeHtml(t('settings.project.title', { name: viewModel.projectName }))}</h2>

      <fieldset class="settings-modal__field">
        <legend class="settings-modal__legend">${escapeHtml(t('settings.claudePromptsLanguage'))}</legend>
        ${renderLanguageRadios(viewModel)}
      </fieldset>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.aiProvider'))}</span>
        <select name="provider" class="settings-modal__select">
          ${renderProviderOptions(viewModel.provider ?? DEFAULT_AI_PROVIDER)}
        </select>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.aiModel'))}</span>
        <select name="model" class="settings-modal__select">
          ${renderModelOptionsForProvider(viewModel.provider ?? DEFAULT_AI_PROVIDER, viewModel.model)}
        </select>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.defaultModel'))}</span>
        <select name="defaultModel" class="settings-modal__select">
          ${renderModelOptions(viewModel)}
        </select>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.reviewSkill'))}</span>
        <input type="text" name="reviewSkill" value="${escapeHtml(viewModel.reviewSkill)}" class="settings-modal__input" />
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.reviewFollowupSkill'))}</span>
        <input type="text" name="reviewFollowupSkill" value="${escapeHtml(viewModel.reviewFollowupSkill)}" class="settings-modal__input" />
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.externalLink'))}</span>
        <input type="url" name="externalLink" value="${escapeHtml(viewModel.externalLink)}" placeholder="${escapeHtml(t('settings.externalLinkPlaceholder'))}" class="settings-modal__input" />
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.qualityThreshold'))}</span>
        <select name="qualityThreshold" class="settings-modal__input">
          ${['', ...QUALITY_GRADES]
            .map(
              (grade) =>
                `<option value="${grade}"${grade === viewModel.qualityThreshold ? ' selected' : ''}>${escapeHtml(grade === '' ? t('settings.qualityThresholdNone') : grade)}</option>`,
            )
            .join('')}
        </select>
        <span class="settings-modal__hint">${escapeHtml(t('settings.qualityThresholdHint'))}</span>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.reviewMode'))}</span>
        <select name="reviewMode" class="settings-modal__input">
          ${REVIEW_MODES.map(
            (mode) =>
              `<option value="${mode.value}"${mode.value === viewModel.reviewMode ? ' selected' : ''}>${escapeHtml(t(mode.labelKey))}</option>`,
          ).join('')}
        </select>
        <span class="settings-modal__hint">${escapeHtml(t('settings.reviewModeHint'))}</span>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.maxConcurrentReviews'))}</span>
        <input name="maxConcurrentReviews" type="number" value="${escapeHtml(viewModel.maxConcurrentReviews)}" min="1" max="10" step="1" class="settings-modal__input" />
        <span class="settings-modal__hint">${escapeHtml(t('settings.maxConcurrentReviewsHint'))}</span>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.maxDiffLines'))}</span>
        <input name="maxDiffLines" type="number" value="${escapeHtml(viewModel.maxDiffLines)}" min="1" step="1" placeholder="${escapeHtml(t('settings.maxDiffLinesPlaceholder'))}" class="settings-modal__input" />
        <span class="settings-modal__hint">${escapeHtml(t('settings.maxDiffLinesHint'))}</span>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.dormantThresholdDays'))}</span>
        <select name="dormantThresholdDays" class="settings-modal__select">
          ${DORMANT_THRESHOLD_OPTIONS.map(
            (days) =>
              `<option value="${days}"${days === (viewModel.dormantThresholdDays ?? DEFAULT_DORMANT_THRESHOLD_DAYS) ? ' selected' : ''}>${escapeHtml(t('settings.dormantThresholdDaysOption', { days }))}</option>`,
          ).join('')}
        </select>
        <span class="settings-modal__hint">${escapeHtml(t('settings.dormantThresholdDaysHint'))}</span>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.reviewSlaHours'))}</span>
        <input name="reviewSlaHours" type="number" value="${escapeHtml(viewModel.reviewSlaHours ?? String(DEFAULT_REVIEW_SLA_HOURS))}" min="${MIN_REVIEW_SLA_HOURS}" max="${MAX_REVIEW_SLA_HOURS}" step="1" class="settings-modal__input" />
        <span class="settings-modal__hint">${escapeHtml(t('settings.reviewSlaHoursHint'))}</span>
      </label>

      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('settings.reviewSlaWarningPercent'))}</span>
        <input name="reviewSlaWarningPercent" type="number" value="${escapeHtml(viewModel.reviewSlaWarningPercent ?? String(DEFAULT_REVIEW_SLA_WARNING_PERCENT))}" min="${MIN_REVIEW_SLA_WARNING_PERCENT}" max="${MAX_REVIEW_SLA_WARNING_PERCENT}" step="1" class="settings-modal__input" />
        <span class="settings-modal__hint">${escapeHtml(t('settings.reviewSlaWarningPercentHint'))}</span>
      </label>

      <p class="settings-modal__error" aria-live="polite"></p>

      <div class="settings-modal__actions">
        <button type="button" class="settings-modal__cancel">${escapeHtml(t('settings.cancel'))}</button>
        <button type="submit" class="settings-modal__submit">${escapeHtml(t('settings.save'))}</button>
      </div>
    </form>
  `.trim();
}

export function validateDormantThresholdDays(value) {
  if (DORMANT_THRESHOLD_OPTIONS.includes(String(value))) return { ok: true };
  return { ok: false, message: DORMANT_THRESHOLD_ERROR };
}

/**
 * Validates reviewSlaHours input: empty string resets to default (24h),
 * otherwise integer in [4, 120]. Mirrors server-side validation.
 *
 * @param {string} value
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function validateReviewSlaHours(value) {
  const trimmed = String(value).trim();
  if (trimmed === '') return { ok: true };
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false, message: REVIEW_SLA_TARGET_HOURS_ERROR };
  }
  const parsed = Number(trimmed);
  if (parsed < MIN_REVIEW_SLA_HOURS || parsed > MAX_REVIEW_SLA_HOURS) {
    return { ok: false, message: REVIEW_SLA_TARGET_HOURS_ERROR };
  }
  return { ok: true };
}

/**
 * Validates reviewSlaWarningPercent input: empty string resets to default (75%),
 * otherwise integer in [50, 90]. Mirrors server-side validation.
 *
 * @param {string} value
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function validateReviewSlaWarningPercent(value) {
  const trimmed = String(value).trim();
  if (trimmed === '') return { ok: true };
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false, message: REVIEW_SLA_WARNING_PERCENT_ERROR };
  }
  const parsed = Number(trimmed);
  if (parsed < MIN_REVIEW_SLA_WARNING_PERCENT || parsed > MAX_REVIEW_SLA_WARNING_PERCENT) {
    return { ok: false, message: REVIEW_SLA_WARNING_PERCENT_ERROR };
  }
  return { ok: true };
}

/**
 * Validates qualityThreshold input: empty string means "clear", otherwise a grade
 * from A to E. Mirrors server-side validation.
 *
 * @param {string} value
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function validateQualityThreshold(value) {
  if (value === '' || QUALITY_GRADES.includes(value)) return { ok: true };
  return { ok: false, message: QUALITY_THRESHOLD_ERROR };
}

/**
 * Validates maxDiffLines input: empty string means "clear", otherwise must parse
 * as a positive integer. Mirrors server-side validation in updateProjectConfig.usecase.ts.
 *
 * @param {string} value
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function validateMaxDiffLines(value) {
  if (value === '') return { ok: true };
  if (!/^-?\d+$/.test(value)) {
    return { ok: false, message: MAX_DIFF_LINES_ERROR };
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return { ok: false, message: MAX_DIFF_LINES_ERROR };
  }
  return { ok: true };
}

/**
 * Mirrors the server-side validation in projectConcurrencyCap.valueObject.ts.
 * Empty value is required; non-integer or out-of-range [1, 10] are rejected.
 *
 * @param {string} value
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function validateMaxConcurrentReviews(value) {
  if (value === '') {
    return { ok: false, message: PROJECT_CAP_REQUIRED_MESSAGE };
  }
  if (!/^-?\d+$/.test(value)) {
    return { ok: false, message: PROJECT_CAP_NOT_INTEGER_MESSAGE };
  }
  const parsed = Number(value);
  if (parsed < 1 || parsed > 10) {
    return { ok: false, message: PROJECT_CAP_OUT_OF_RANGE_MESSAGE };
  }
  return { ok: true };
}

/**
 * Mirrors the server-side regex from updateProjectConfig.usecase.ts.
 *
 * @param {string} value
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function validateExternalLink(value) {
  if (value === '') return { ok: true };
  if (value.startsWith('http://')) {
    return { ok: false, message: 'Le lien doit être en HTTPS' };
  }
  if (!/^https:\/\/.+/.test(value)) {
    return { ok: false, message: 'URL invalide' };
  }
  return { ok: true };
}

/**
 * Extracts a whitelisted payload from a FormData-like object (FormData or Map).
 *
 * @param {FormData | Map<string, string>} form
 * @returns {Record<string, string>}
 */
export function extractFormPayload(form) {
  /** @type {Record<string, string>} */
  const payload = {};
  for (const key of EDITABLE_KEYS) {
    const value = typeof form.get === 'function' ? form.get(key) : undefined;
    if (typeof value === 'string') {
      payload[key] = value;
    }
  }
  return payload;
}
