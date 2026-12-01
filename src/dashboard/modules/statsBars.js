/**
 * Dashboard module — proportional HTML bars of the stats page (grades and bug categories).
 */

import { escapeHtml } from './html.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

const GRADES = ['A', 'B', 'C', 'D', 'E'];

/**
 * @param {number} part
 * @param {number} whole
 * @returns {number}
 */
export function percentOf(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/**
 * @param {Record<string, number>} grades
 * @returns {string}
 */
export function renderGradeBars(grades) {
  const total = GRADES.reduce((sum, grade) => sum + (grades[grade] ?? 0), 0);
  const rows = GRADES.map((grade) => {
    const count = grades[grade] ?? 0;
    return `
      <div class="stats-grade-row is-${grade}">
        <span class="stats-grade-badge">${grade}</span>
        <span class="stats-bar"><span class="stats-bar-fill" style="width:${percentOf(count, total)}%"></span></span>
        <span class="stats-bar-value">${count}</span>
      </div>`;
  }).join('');
  return `<div class="stats-bars">${rows}</div>`;
}

/**
 * @param {{ isEmpty?: boolean, bars?: Array<{ categoryKey: string, count: number }> } | null | undefined} bugsByCategory
 * @param {Translate} t
 * @returns {string}
 */
export function renderCategoryBars(bugsByCategory, t) {
  const bars = bugsByCategory?.bars ?? [];
  if (bugsByCategory?.isEmpty || bars.length === 0) {
    return `<p class="stats-empty">${t('stats.noCategoryData')}</p>`;
  }
  const highest = Math.max(...bars.map((bar) => bar.count));
  const rows = bars
    .map(
      (bar) => `
      <div class="stats-category-row is-${escapeHtml(bar.categoryKey)}">
        <span class="stats-category-label">${t(`stats.category.${bar.categoryKey}`)}</span>
        <span class="stats-bar"><span class="stats-bar-fill" style="width:${percentOf(bar.count, highest)}%"></span></span>
        <span class="stats-bar-value">${bar.count}</span>
      </div>`,
    )
    .join('');
  return `<div class="stats-bars">${rows}</div>`;
}
