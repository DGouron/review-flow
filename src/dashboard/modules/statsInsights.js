/**
 * Dashboard module — key insight cards of the stats page, worded in the reader language
 * from the language-neutral key, variant and facts sent by the server.
 */

import { escapeHtml } from './html.js';
import { formatStatNumber, localeOf } from './statsFormat.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

const RISING_VARIANTS = new Set(['up', 'rose']);

/**
 * @param {string | number} value
 * @param {'en' | 'fr'} language
 * @returns {string}
 */
function formatFact(value, language) {
  if (typeof value !== 'number') return escapeHtml(String(value));
  if (Number.isInteger(value)) return formatStatNumber(value);
  return new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 1 }).format(value);
}

/**
 * @param {{ variant: string, facts?: Record<string, string | number> }} card
 * @param {Translate} t
 * @param {'en' | 'fr'} language
 * @returns {Record<string, string>}
 */
function insightParams(card, t, language) {
  const facts = card.facts ?? {};
  const params = Object.fromEntries(
    Object.entries(facts).map(([name, value]) => [name, formatFact(value, language)]),
  );
  if (typeof facts.category === 'string') params.category = t(`stats.category.${facts.category}`);
  if (typeof facts.changePercent === 'number') {
    params.change = `${RISING_VARIANTS.has(card.variant) ? '+' : '−'}${facts.changePercent}%`;
  }
  return params;
}

/**
 * @param {{ isEmpty?: boolean, cards?: Array<{ key: string, variant: string, facts?: Record<string, string | number> }> } | null | undefined} keyInsights
 * @param {Translate} t
 * @param {'en' | 'fr'} language
 * @returns {string}
 */
export function renderInsights(keyInsights, t, language) {
  const cards = keyInsights?.cards ?? [];
  if (cards.length === 0) return `<p class="stats-empty">${t('stats.noKeyInsights')}</p>`;
  const renderInsight = (card) => {
    const params = insightParams(card, t, language);
    return `
        <article class="stats-insight">
          <h4>${t(`stats.insight.${card.key}.${card.variant}`, params)}</h4>
          <p>${t(`stats.insight.${card.key}.body`, params)}</p>
        </article>`;
  };
  return `<div class="stats-insights">${cards.map(renderInsight).join('')}</div>`;
}
