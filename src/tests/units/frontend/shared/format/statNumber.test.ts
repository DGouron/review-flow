import {
  formatPeriodDay,
  formatStatNumber,
  localeOf,
} from '@/frontend/shared/format/statNumber.js';

describe('formatStatNumber', () => {
  it('groups thousands with a narrow no-break space', () => {
    expect(formatStatNumber(253962)).toBe('253 962');
  });

  it('keeps small numbers untouched', () => {
    expect(formatStatNumber(42)).toBe('42');
  });

  it('rounds and writes negatives with a minus sign', () => {
    expect(formatStatNumber(-6300.4)).toBe('−6 300');
  });

  it('renders a missing value as a dash', () => {
    expect(formatStatNumber(null)).toBe('—');
    expect(formatStatNumber(Number.NaN)).toBe('—');
  });
});

describe('localeOf', () => {
  it('maps the reader language to a display locale', () => {
    expect(localeOf('fr')).toBe('fr-FR');
    expect(localeOf('en')).toBe('en-GB');
  });
});

describe('formatPeriodDay', () => {
  it('writes an ISO day with the short month of the reader language', () => {
    expect(formatPeriodDay('2026-05-14', 'fr')).toBe('14 mai 2026');
    expect(formatPeriodDay('2026-05-14', 'en')).toBe('14 May 2026');
  });

  it('keeps the calendar day whatever the local time zone', () => {
    expect(formatPeriodDay('2026-11-30', 'en')).toBe('30 Nov 2026');
  });
});
