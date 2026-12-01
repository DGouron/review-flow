/**
 * Dashboard module — number and date formatting shared by the stats page sections.
 */

/**
 * @param {number | null | undefined} value
 * @returns {string}
 */
export function formatStatNumber(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  const sign = value < 0 ? '−' : '';
  const digits = String(Math.round(Math.abs(value)));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * @param {'en' | 'fr'} language
 * @returns {string}
 */
export function localeOf(language) {
  return language === 'fr' ? 'fr-FR' : 'en-GB';
}

/**
 * @param {string} isoDay
 * @param {'en' | 'fr'} language
 * @returns {string}
 */
export function formatPeriodDay(isoDay, language) {
  const options = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  return new Intl.DateTimeFormat(localeOf(language), options).format(
    new Date(`${isoDay}T00:00:00Z`),
  );
}
