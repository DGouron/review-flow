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
function renderLanguageSelect(viewModel) {
  const options = SUPPORTED_LANGUAGES.map((value) => {
    const selected = viewModel.language === value ? ' selected' : '';
    const label = value === 'fr' ? 'Français' : 'English';
    return `<option value="${escapeHtml(value)}"${selected}>${escapeHtml(label)}</option>`;
  }).join('');
  return `<select name="language" class="settings-modal__select">${options}</select>`;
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

const SLIDERS_ICON =
  '<svg class="settings-modal__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/></svg>';

const SLA_PRESET_HOURS = ['12', '24', '48', '72', '120'];

/**
 * @typedef {{ model: string, triggerMode: string, reviewTimeout: { minutes: number, min: number, max: number } }} GlobalReviewSettings
 */

/**
 * @param {{ label: string, control: string, hint?: string, modifier?: string }} field
 * @returns {string}
 */
function renderField({ label, control, hint = '', modifier = '' }) {
  const title = hint ? ` title="${escapeHtml(hint)}"` : '';
  return `<label class="settings-modal__field${modifier}"${title}><span class="settings-modal__label">${escapeHtml(label)}</span>${control}</label>`;
}

/**
 * @param {string} value
 * @param {string} labelKey
 * @param {string} current
 * @returns {string}
 */
function renderTranslatedOption(value, labelKey, current) {
  return `<option value="${escapeHtml(value)}"${value === current ? ' selected' : ''}>${escapeHtml(t(labelKey))}</option>`;
}

/** @returns {string} */
function renderUiLanguageField() {
  return renderField({
    label: t('settings.uiLanguage'),
    control:
      '<select id="settings-modal-ui-language" class="settings-modal__select" onchange="changeLanguage(this.value)"><option value="en">English</option><option value="fr">Français</option></select>',
  });
}

/**
 * @param {string} triggerMode
 * @returns {string}
 */
function renderTriggerModeField(triggerMode) {
  return renderField({
    label: t('settings.global.trigger'),
    control: `<select id="trigger-mode-select" class="settings-modal__select">${renderTranslatedOption('semi-auto', 'triggerMode.semiAuto', triggerMode)}${renderTranslatedOption('full-auto', 'triggerMode.fullAuto', triggerMode)}</select>`,
  });
}

/**
 * @param {GlobalReviewSettings['reviewTimeout']} timeout
 * @returns {string}
 */
function renderTimeoutField(timeout) {
  return renderField({
    label: t('settings.global.timeout'),
    control: `<input id="review-timeout-input" class="settings-modal__input settings-modal__input--mono" type="number" step="5" value="${escapeHtml(String(timeout.minutes))}" min="${escapeHtml(String(timeout.min))}" max="${escapeHtml(String(timeout.max))}" />`,
  });
}

/**
 * Review settings shared by every project: they used to sit in the header.
 *
 * @param {GlobalReviewSettings} settings
 * @returns {string}
 */
export function renderGlobalSettingsHtml(settings) {
  return `
    <fieldset class="settings-modal__field settings-modal__global">
      <legend class="settings-modal__legend">${escapeHtml(t('settings.global.title'))}</legend>
      ${renderField({
        label: t('settings.global.model'),
        control: `<select id="model-select" class="settings-modal__select">${renderTranslatedOption('opus', 'model.opus', settings.model)}${renderTranslatedOption('sonnet', 'model.sonnet', settings.model)}</select>`,
      })}
      ${renderTriggerModeField(settings.triggerMode)}
      ${renderTimeoutField(settings.reviewTimeout)}
      ${renderUiLanguageField()}
    </fieldset>
  `.trim();
}

/**
 * @param {number} targetHours
 * @param {number} warningPercent
 * @returns {string}
 */
export function formatSlaWarningValue(targetHours, warningPercent) {
  return `${warningPercent}% (${Math.round((targetHours * warningPercent) / 100)}h)`;
}

/**
 * @param {number} breachCount
 * @returns {{ label: string, tone: 'ok' | 'breach' }}
 */
export function buildSlaImpactViewModel(breachCount) {
  return {
    label: t('settings.slaImpactValue', { count: breachCount }),
    tone: breachCount > 0 ? 'breach' : 'ok',
  };
}

/**
 * @param {string} titleHtml
 * @returns {string}
 */
function renderDialogHeader(titleHtml) {
  return `<div class="settings-modal__header"><div class="settings-modal__heading">${SLIDERS_ICON}<h2 class="settings-modal__title" id="settings-modal-title">${titleHtml}</h2></div><button type="button" class="settings-modal__close" data-action="close-settings" aria-label="${escapeHtml(t('settings.cancel'))}">✕</button></div>`;
}

/**
 * @param {'sla' | 'project'} activeTab
 * @returns {string}
 */
function renderTabs(activeTab) {
  const tab = (key, labelKey) =>
    `<button type="button" role="tab" class="settings-modal__tab${activeTab === key ? ' is-active' : ''}" data-settings-tab="${key}" aria-selected="${activeTab === key ? 'true' : 'false'}">${escapeHtml(t(labelKey))}</button>`;
  return `<div class="settings-modal__tabs" role="tablist">${tab('sla', 'settings.tabSla')}${tab('project', 'settings.tabProject')}</div>`;
}

/**
 * @param {string} currentHours
 * @returns {string}
 */
function renderSlaTargetSection(currentHours) {
  const presets = SLA_PRESET_HOURS.map((hours) => {
    const label = hours === '120' ? t('settings.slaPresetFiveDays') : `${hours}h`;
    return `<button type="button" class="settings-modal__preset${currentHours === hours ? ' is-active' : ''}" data-sla-preset="${hours}">${escapeHtml(label)}</button>`;
  }).join('');
  return `
    <div class="settings-modal__section">
      <label class="settings-modal__heading-label" for="settings-sla-hours" title="${escapeHtml(t('settings.reviewSlaHoursHint'))}">${escapeHtml(t('settings.reviewSlaHours'))}</label>
      <div class="settings-modal__presets">${presets}</div>
      <input id="settings-sla-hours" name="reviewSlaHours" type="range" min="${MIN_REVIEW_SLA_HOURS}" max="${MAX_REVIEW_SLA_HOURS}" step="1" value="${escapeHtml(currentHours)}" class="settings-modal__range" />
    </div>`;
}

/**
 * @param {string} currentHours
 * @param {string} warningPercent
 * @returns {string}
 */
function renderSlaWarningSection(currentHours, warningPercent) {
  return `
    <div class="settings-modal__section settings-modal__section--compact">
      <div class="settings-modal__row">
        <label class="settings-modal__label" for="settings-sla-warning" title="${escapeHtml(t('settings.reviewSlaWarningPercentHint'))}">${escapeHtml(t('settings.reviewSlaWarningPercent'))}</label>
        <output for="settings-sla-warning" class="settings-modal__value mono" data-sla-warning-output>${escapeHtml(formatSlaWarningValue(Number(currentHours), Number(warningPercent)))}</output>
      </div>
      <input id="settings-sla-warning" name="reviewSlaWarningPercent" type="range" min="${MIN_REVIEW_SLA_WARNING_PERCENT}" max="${MAX_REVIEW_SLA_WARNING_PERCENT}" step="1" value="${escapeHtml(warningPercent)}" class="settings-modal__range settings-modal__range--warn" />
    </div>`;
}

/**
 * @param {string} dormantThresholdDays
 * @returns {string}
 */
function renderDormantPolicySection(dormantThresholdDays) {
  const options = DORMANT_THRESHOLD_OPTIONS.map(
    (days) =>
      `<option value="${days}"${days === dormantThresholdDays ? ' selected' : ''}>${escapeHtml(t('settings.dormantThresholdDaysOption', { days }))}</option>`,
  ).join('');
  return `
    <div class="settings-modal__section settings-modal__section--divided">
      <div class="settings-modal__heading-label">${escapeHtml(t('settings.dormantPolicy'))}</div>
      ${renderField({
        label: t('settings.dormantThresholdDays'),
        hint: t('settings.dormantThresholdDaysHint'),
        control: `<select name="dormantThresholdDays" class="settings-modal__select">${options}</select>`,
      })}
    </div>`;
}

/**
 * @param {number | null | undefined} breachCount
 * @returns {string}
 */
function renderSlaImpact(breachCount) {
  if (typeof breachCount !== 'number') return '';
  const impact = buildSlaImpactViewModel(breachCount);
  return `<div class="settings-modal__impact"><span class="settings-modal__impact-label">${escapeHtml(t('settings.slaImpact'))}</span><span class="settings-modal__impact-value mono is-${impact.tone}" data-sla-impact>${escapeHtml(impact.label)}</span></div>`;
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @param {number | null | undefined} slaImpactCount
 * @returns {string}
 */
function renderSlaPanel(viewModel, slaImpactCount) {
  const currentHours = viewModel.reviewSlaHours ?? String(DEFAULT_REVIEW_SLA_HOURS);
  const warningPercent =
    viewModel.reviewSlaWarningPercent ?? String(DEFAULT_REVIEW_SLA_WARNING_PERCENT);
  return [
    renderSlaTargetSection(currentHours),
    renderSlaWarningSection(currentHours, warningPercent),
    renderDormantPolicySection(viewModel.dormantThresholdDays ?? DEFAULT_DORMANT_THRESHOLD_DAYS),
    renderSlaImpact(slaImpactCount),
  ].join('');
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @returns {string}
 */
function renderEngineFields(viewModel) {
  const provider = viewModel.provider ?? DEFAULT_AI_PROVIDER;
  const reviewModes = REVIEW_MODES.map(
    (mode) =>
      `<option value="${mode.value}"${mode.value === viewModel.reviewMode ? ' selected' : ''}>${escapeHtml(t(mode.labelKey))}</option>`,
  ).join('');
  return [
    renderField({
      label: t('settings.aiProvider'),
      control: `<select name="provider" class="settings-modal__select">${renderProviderOptions(provider)}</select>`,
    }),
    renderField({
      label: t('settings.aiModel'),
      control: `<select name="model" class="settings-modal__select settings-modal__input--mono">${renderModelOptionsForProvider(provider, viewModel.model)}</select>`,
    }),
    renderField({
      label: t('settings.reviewMode'),
      hint: t('settings.reviewModeHint'),
      modifier: ' settings-modal__field--full',
      control: `<select name="reviewMode" class="settings-modal__select">${reviewModes}</select>`,
    }),
  ].join('');
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @param {GlobalReviewSettings | undefined} globalSettings
 * @returns {string}
 */
function renderWorkflowFields(viewModel, globalSettings) {
  const monoInput = 'class="settings-modal__input settings-modal__input--mono"';
  return [
    renderField({
      label: t('settings.claudePromptsLanguage'),
      control: renderLanguageSelect(viewModel),
    }),
    globalSettings ? renderTriggerModeField(globalSettings.triggerMode) : '',
    renderField({
      label: t('settings.maxConcurrentReviews'),
      hint: t('settings.maxConcurrentReviewsHint'),
      control: `<input name="maxConcurrentReviews" type="number" value="${escapeHtml(viewModel.maxConcurrentReviews)}" min="1" max="10" step="1" ${monoInput} />`,
    }),
    renderField({
      label: t('settings.maxDiffLines'),
      hint: t('settings.maxDiffLinesHint'),
      control: `<input name="maxDiffLines" type="number" value="${escapeHtml(viewModel.maxDiffLines)}" min="1" step="1" placeholder="${escapeHtml(t('settings.maxDiffLinesPlaceholder'))}" ${monoInput} />`,
    }),
    renderSkillFields(viewModel),
  ].join('');
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @returns {string}
 */
function renderSkillFields(viewModel) {
  const monoInput = 'class="settings-modal__input settings-modal__input--mono"';
  return [
    renderField({
      label: t('settings.reviewSkill'),
      control: `<input type="text" name="reviewSkill" value="${escapeHtml(viewModel.reviewSkill)}" ${monoInput} />`,
    }),
    renderField({
      label: t('settings.reviewFollowupSkill'),
      control: `<input type="text" name="reviewFollowupSkill" value="${escapeHtml(viewModel.reviewFollowupSkill)}" ${monoInput} />`,
    }),
    renderField({
      label: t('settings.defaultModel'),
      modifier: ' settings-modal__field--legacy-hidden',
      control: `<select name="defaultModel" class="settings-modal__select">${renderModelOptions(viewModel)}</select>`,
    }),
  ].join('');
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @param {GlobalReviewSettings | undefined} globalSettings
 * @returns {string}
 */
function renderAdvancedSettings(viewModel, globalSettings) {
  const grades = ['', ...QUALITY_GRADES]
    .map(
      (grade) =>
        `<option value="${grade}"${grade === viewModel.qualityThreshold ? ' selected' : ''}>${escapeHtml(grade === '' ? t('settings.qualityThresholdNone') : grade)}</option>`,
    )
    .join('');
  const fields = [
    renderField({
      label: t('settings.qualityThreshold'),
      hint: t('settings.qualityThresholdHint'),
      control: `<select name="qualityThreshold" class="settings-modal__select">${grades}</select>`,
    }),
    renderField({
      label: t('settings.externalLink'),
      control: `<input type="url" name="externalLink" value="${escapeHtml(viewModel.externalLink)}" placeholder="${escapeHtml(t('settings.externalLinkPlaceholder'))}" class="settings-modal__input" />`,
    }),
    globalSettings ? renderTimeoutField(globalSettings.reviewTimeout) : '',
    globalSettings ? renderUiLanguageField() : '',
  ].join('');
  return `<details class="settings-modal__advanced"><summary class="settings-modal__advanced-toggle">${escapeHtml(t('settings.advanced'))}</summary><div class="settings-modal__grid">${fields}</div></details>`;
}

/**
 * @param {SettingsModalViewModel} viewModel
 * @param {{ globalSettings?: GlobalReviewSettings, initialTab?: 'sla' | 'project', slaImpactCount?: number | null }} [options]
 * @returns {string}
 */
export function renderSettingsModalHtml(viewModel, options = {}) {
  const activeTab = options.initialTab === 'project' ? 'project' : 'sla';
  const title = `${escapeHtml(t('settings.title'))} — <span class="settings-modal__project mono">${escapeHtml(viewModel.projectName)}</span>`;
  const panel = (key, content) =>
    `<div class="settings-modal__panel" data-settings-panel="${key}"${activeTab === key ? '' : ' hidden'}>${content}</div>`;
  return `
    <div class="settings-modal__shell">
      ${renderDialogHeader(title)}
      ${renderTabs(activeTab)}
      <form class="settings-modal__form" method="dialog">
        <div class="settings-modal__body">
          ${panel('sla', renderSlaPanel(viewModel, options.slaImpactCount))}
          ${panel('project', `<div class="settings-modal__grid">${renderEngineFields(viewModel)}${renderWorkflowFields(viewModel, options.globalSettings)}</div>${renderAdvancedSettings(viewModel, options.globalSettings)}`)}
        </div>
        <p class="settings-modal__error" aria-live="polite"></p>
        <div class="settings-modal__actions">
          <button type="button" class="settings-modal__cancel">${escapeHtml(t('settings.cancel'))}</button>
          <button type="submit" class="settings-modal__submit">${escapeHtml(t('settings.save'))}</button>
        </div>
      </form>
    </div>
  `.trim();
}

/**
 * Settings dialog shown without an editable project: a notice plus the shared review settings.
 *
 * @param {{ message: string, isError: boolean, globalSettings: GlobalReviewSettings }} input
 * @returns {string}
 */
export function renderSettingsNoticeModalHtml(input) {
  return `
    <div class="settings-modal__shell">
      ${renderDialogHeader(escapeHtml(t('settings.title')))}
      <form class="settings-modal__form" method="dialog">
        <div class="settings-modal__body">
          <p class="settings-modal__notice${input.isError ? ' is-error' : ''}">${escapeHtml(input.message)}</p>
          ${renderGlobalSettingsHtml(input.globalSettings)}
        </div>
        <div class="settings-modal__actions">
          <button type="submit" class="settings-modal__cancel">${escapeHtml(t('settings.cancel'))}</button>
        </div>
      </form>
    </div>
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
