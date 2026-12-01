/**
 * Dashboard module — persisted shell preferences (SPEC-239).
 * Pure normalization, cycling, localStorage isolation, and header toggle HTML
 * for live FR/EN language, a/A accessibility text scaling, and queue density.
 */

import {
  STORAGE_KEY_LANGUAGE,
  STORAGE_KEY_QUEUE_DENSITY,
  STORAGE_KEY_TEXT_SIZE,
} from './constants.js';
import { escapeHtml } from './html.js';

export const SUPPORTED_LANGUAGES = ['fr', 'en'];
export const TEXT_SIZES = ['normal', 'large', 'xlarge'];
export const TEXT_SIZE_PERCENT = Object.freeze({
  normal: 100,
  large: 115,
  xlarge: 130,
});
export const QUEUE_DENSITIES = ['compact', 'comfortable'];
export const DEFAULT_QUEUE_DENSITY = 'compact';

/**
 * @param {unknown} value
 * @returns {'fr' | 'en' | null}
 */
export function normalizeLanguage(value) {
  return value === 'fr' || value === 'en' ? value : null;
}

/**
 * @returns {'fr' | 'en' | null}
 */
export function readLanguage() {
  try {
    return normalizeLanguage(localStorage.getItem(STORAGE_KEY_LANGUAGE));
  } catch {
    return null;
  }
}

/**
 * @param {'fr' | 'en'} language
 * @returns {void}
 */
export function writeLanguage(language) {
  const normalized = normalizeLanguage(language);
  if (normalized === null) return;
  try {
    localStorage.setItem(STORAGE_KEY_LANGUAGE, normalized);
  } catch {
    // Ignore storage failures in restricted environments.
  }
}

/**
 * The server language is shared by every browser and drives the AI briefs, so it wins;
 * the browser copy only covers a server that has not answered.
 * @param {unknown} serverLanguage
 * @returns {'fr' | 'en' | null}
 */
export function resolveLanguage(serverLanguage) {
  const fromServer = normalizeLanguage(serverLanguage);
  if (fromServer === null) return readLanguage();
  writeLanguage(fromServer);
  return fromServer;
}

/**
 * @param {string} current
 * @returns {'fr' | 'en'}
 */
export function toggleLanguageValue(current) {
  return current === 'fr' ? 'en' : 'fr';
}

/**
 * @param {unknown} value
 * @returns {'normal' | 'large' | 'xlarge'}
 */
export function normalizeTextSize(value) {
  return value === 'large' || value === 'xlarge' ? value : 'normal';
}

/**
 * @returns {'normal' | 'large' | 'xlarge'}
 */
export function readTextSize() {
  try {
    return normalizeTextSize(localStorage.getItem(STORAGE_KEY_TEXT_SIZE));
  } catch {
    return 'normal';
  }
}

/**
 * @param {'normal' | 'large' | 'xlarge'} size
 * @returns {void}
 */
export function writeTextSize(size) {
  try {
    localStorage.setItem(STORAGE_KEY_TEXT_SIZE, normalizeTextSize(size));
  } catch {
    // Ignore storage failures in restricted environments.
  }
}

/**
 * @param {string} current
 * @returns {'normal' | 'large' | 'xlarge'}
 */
export function nextTextSize(current) {
  const normalized = normalizeTextSize(current);
  const nextIndex = (TEXT_SIZES.indexOf(normalized) + 1) % TEXT_SIZES.length;
  return /** @type {'normal' | 'large' | 'xlarge'} */ (TEXT_SIZES[nextIndex]);
}

/**
 * @param {string} size
 * @returns {number}
 */
export function textSizePercentOf(size) {
  return TEXT_SIZE_PERCENT[normalizeTextSize(size)];
}

/**
 * @param {unknown} value
 * @returns {'compact' | 'comfortable'}
 */
export function normalizeQueueDensity(value) {
  return value === 'comfortable' ? 'comfortable' : DEFAULT_QUEUE_DENSITY;
}

/**
 * @returns {'compact' | 'comfortable'}
 */
export function readQueueDensity() {
  try {
    return normalizeQueueDensity(localStorage.getItem(STORAGE_KEY_QUEUE_DENSITY));
  } catch {
    return DEFAULT_QUEUE_DENSITY;
  }
}

/**
 * @param {'compact' | 'comfortable'} density
 * @returns {void}
 */
export function writeQueueDensity(density) {
  try {
    localStorage.setItem(STORAGE_KEY_QUEUE_DENSITY, normalizeQueueDensity(density));
  } catch {
    // Ignore storage failures in restricted environments.
  }
}

/**
 * @param {'fr' | 'en'} language
 * @param {(key: string, params?: Record<string, string | number>) => string} t
 * @returns {string}
 */
export function renderLanguageToggleHtml(language, t) {
  const isFr = language === 'fr';
  const label = t('shell.language.toggle');
  return `<button type="button" class="pill pill-toggle language-toggle" data-action="toggle-language" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" aria-pressed="${isFr ? 'true' : 'false'}"><span class="mono${isFr ? ' is-active' : ''}">FR</span><span class="pill-sep" aria-hidden="true">/</span><span class="mono${isFr ? '' : ' is-active'}">EN</span></button>`;
}

/**
 * @param {'normal' | 'large' | 'xlarge'} size
 * @param {(key: string, params?: Record<string, string | number>) => string} t
 * @returns {string}
 */
export function renderTextSizeToggleHtml(size, t) {
  const normalized = normalizeTextSize(size);
  const percent = textSizePercentOf(normalized);
  const scaleLabel = t(`shell.textSize.${normalized}`);
  const title = t('shell.textSize.title', { label: scaleLabel, percent });
  return `<button type="button" class="pill pill-toggle text-size-toggle" data-action="cycle-text-size" data-text-size="${normalized}" aria-label="${escapeHtml(title)}" title="${escapeHtml(title)}"><span class="text-size-glyph" aria-hidden="true"><span class="text-size-glyph-small">a</span>/<span class="text-size-glyph-large">A</span></span><span class="mono pill-hint">${percent}%</span></button>`;
}
