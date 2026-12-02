import type { Language } from '@/frontend/shared/foundation/translator.js';

const NARROW_NO_BREAK_SPACE = ' ';
const MINUS_SIGN = '−';
const MISSING_FIGURE = '—';

/** Rounded figure grouped by three with a narrow no-break space; `—` when there is no number. */
export function formatStatNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return MISSING_FIGURE;
  const sign = value < 0 ? MINUS_SIGN : '';
  const digits = String(Math.round(Math.abs(value)));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NO_BREAK_SPACE);
}

export function localeOf(language: Language): string {
  return language === 'fr' ? 'fr-FR' : 'en-GB';
}

/** `2026-05-14` → `14 May 2026` / `14 mai 2026`, read in UTC so the calendar day never shifts. */
export function formatPeriodDay(isoDay: string, language: Language): string {
  return new Intl.DateTimeFormat(localeOf(language), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDay}T00:00:00Z`));
}
