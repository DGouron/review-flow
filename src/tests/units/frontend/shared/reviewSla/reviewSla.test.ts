import {
  compareBySlaUrgency,
  DEFAULT_REVIEW_SLA_CONFIG,
  evaluateReviewSla,
  formatSlaDuration,
  formatSlaOverrun,
  normalizeReviewSlaConfig,
} from '@/frontend/shared/reviewSla/reviewSla.js';

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse('2026-12-02T12:00:00.000Z');
const units = { day: 'd', month: 'mo' };

function hoursAgo(hours: number): string {
  return new Date(NOW - hours * HOUR).toISOString();
}

describe('review SLA', () => {
  it('normalizes missing or out-of-range config values back to 24 h and 75 %', () => {
    expect(normalizeReviewSlaConfig(null)).toEqual(DEFAULT_REVIEW_SLA_CONFIG);
    expect(normalizeReviewSlaConfig({ targetHours: 3, warningPercent: 95 })).toEqual({
      targetHours: 24,
      warningPercent: 75,
    });
    expect(normalizeReviewSlaConfig({ targetHours: 48, warningPercent: 60 })).toEqual({
      targetHours: 48,
      warningPercent: 60,
    });
  });

  it('is ok under the warning, warns from 75 % included and breaches beyond the target', () => {
    const config = { targetHours: 24, warningPercent: 75 };

    expect(evaluateReviewSla(hoursAgo(10), NOW, config).state).toBe('ok');
    expect(evaluateReviewSla(hoursAgo(18), NOW, config).state).toBe('warn');
    expect(evaluateReviewSla(hoursAgo(24), NOW, config).state).toBe('warn');
    const breach = evaluateReviewSla(hoursAgo(30), NOW, config);
    expect(breach).toMatchObject({
      state: 'breach',
      overrunHours: 6,
      elapsedHours: 30,
      percent: 125,
    });
  });

  it('counts no elapsed time without a parsable last activity', () => {
    const status = evaluateReviewSla(null, NOW, DEFAULT_REVIEW_SLA_CONFIG);

    expect(status).toMatchObject({ state: 'ok', elapsedMilliseconds: 0, percent: 0 });
    expect(
      evaluateReviewSla('not a date', NOW, DEFAULT_REVIEW_SLA_CONFIG).elapsedMilliseconds,
    ).toBe(0);
  });

  it('formats minutes, hours, days with hours, days and months', () => {
    expect(formatSlaDuration(42 * 60 * 1000, units)).toBe('42m');
    expect(formatSlaDuration(5 * HOUR, units)).toBe('5h');
    expect(formatSlaDuration(51 * HOUR, units)).toBe('2d 3h');
    expect(formatSlaDuration(5 * 24 * HOUR, units)).toBe('5d');
    expect(formatSlaDuration(60 * 24 * HOUR, { day: 'j', month: 'mois' })).toBe('2 mois');
    expect(formatSlaDuration(Number.NaN, units)).toBe('0m');
  });

  it('reads a strict breach under one minute as +1m', () => {
    expect(formatSlaOverrun(10_000, units)).toBe('+1m');
    expect(formatSlaOverrun(3 * HOUR, units)).toBe('+3h');
  });

  it('sorts breaches by longest overrun, then the highest ratio, then the longest idle', () => {
    const config = DEFAULT_REVIEW_SLA_CONFIG;
    const small = { sla: evaluateReviewSla(hoursAgo(26), NOW, config), idleDays: 0 };
    const large = { sla: evaluateReviewSla(hoursAgo(40), NOW, config), idleDays: 0 };
    const warn = { sla: evaluateReviewSla(hoursAgo(20), NOW, config), idleDays: 0 };
    const none = { sla: null, idleDays: 3 };
    const longIdle = { sla: null, idleDays: 9 };

    expect([warn, none, small, large, longIdle].sort(compareBySlaUrgency)).toEqual([
      large,
      small,
      warn,
      longIdle,
      none,
    ]);
  });
});
