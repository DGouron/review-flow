import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REVIEW_SLA_CONFIG,
  REVIEW_SLA_TARGET_HOURS_ERROR,
  REVIEW_SLA_WARNING_PERCENT_ERROR,
  compareBySlaUrgency,
  evaluateRowSla,
  formatSlaDuration,
  formatSlaOverrun,
  normalizeReviewSlaConfig,
  renderSlaCompactIndicator,
  renderSlaDetailProgress,
} from '@/dashboard/modules/reviewSla.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

function hoursAgo(hours: number): string {
  return new Date(NOW - hours * HOUR_MS).toISOString();
}

const translate = (key: string, params?: Record<string, string | number>): string => {
  if (!params) return key;
  return `${key}:${Object.entries(params)
    .map(([entryKey, value]) => `${entryKey}=${value}`)
    .join(',')}`;
};

describe('dashboard reviewSla module', () => {
  it('exports expected default constants and French error messages', () => {
    expect(DEFAULT_REVIEW_SLA_CONFIG).toEqual({ targetHours: 24, warningPercent: 75 });
    expect(REVIEW_SLA_TARGET_HOURS_ERROR).toBe(
      'Le délai SLA doit être compris entre 4 et 120 heures',
    );
    expect(REVIEW_SLA_WARNING_PERCENT_ERROR).toBe(
      "Le seuil d'alerte doit être compris entre 50 % et 90 %",
    );
  });

  it('normalizes missing or out-of-range config values back to defaults', () => {
    expect(normalizeReviewSlaConfig(null)).toEqual({ targetHours: 24, warningPercent: 75 });
    expect(normalizeReviewSlaConfig({ targetHours: 2, warningPercent: 95 })).toEqual({
      targetHours: 24,
      warningPercent: 75,
    });
    expect(normalizeReviewSlaConfig({ targetHours: 48, warningPercent: 80 })).toEqual({
      targetHours: 48,
      warningPercent: 80,
    });
  });

  it('evaluates ok, warn (exact 75% and 100% boundaries), and breach states accurately', () => {
    const ok = evaluateRowSla({
      lastActivityAt: hoursAgo(10),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });
    expect(ok).toMatchObject({ state: 'ok', elapsedHours: 10, overrunHours: 0, percent: 42 });

    const exactWarn = evaluateRowSla({
      lastActivityAt: hoursAgo(18),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });
    expect(exactWarn.state).toBe('warn');
    expect(exactWarn.percent).toBe(75);

    const exactTarget = evaluateRowSla({
      lastActivityAt: hoursAgo(24),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });
    expect(exactTarget.state).toBe('warn');
    expect(exactTarget.overrunMs).toBe(0);

    const breach = evaluateRowSla({
      lastActivityAt: hoursAgo(30),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });
    expect(breach).toMatchObject({ state: 'breach', elapsedHours: 30, overrunHours: 6 });
  });

  it('formats durations and overruns with minimum +1m floor on sub-minute strict breaches', () => {
    expect(formatSlaDuration(10 * HOUR_MS)).toBe('10h');
    expect(formatSlaDuration(35 * MINUTE_MS)).toBe('35m');
    expect(formatSlaDuration(0)).toBe('0m');
    expect(formatSlaOverrun(6 * HOUR_MS)).toBe('+6h');
    expect(formatSlaOverrun(20 * MINUTE_MS)).toBe('+20m');
    expect(formatSlaOverrun(5000)).toBe('+1m');
  });

  it('reads long waits in days, then months, with localised units', () => {
    const french = { day: 'j', month: 'mois' };
    const DAY_MS = 24 * HOUR_MS;

    expect(formatSlaDuration(23 * HOUR_MS, french)).toBe('23h');
    expect(formatSlaDuration(54 * HOUR_MS, french)).toBe('2j 6h');
    expect(formatSlaDuration(2 * DAY_MS, french)).toBe('2j');
    expect(formatSlaDuration(5 * DAY_MS + 3 * HOUR_MS, french)).toBe('5j');
    expect(formatSlaDuration(65 * DAY_MS, french)).toBe('2 mois');
    expect(formatSlaOverrun(60 * HOUR_MS, french)).toBe('+2j 12h');
    expect(formatSlaDuration(30 * HOUR_MS)).toBe('1d 6h');
  });

  it('flags a breach with a flame and a wait with a clock in the compact indicator', () => {
    const breach = evaluateRowSla({
      lastActivityAt: hoursAgo(30),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });
    const onTrack = evaluateRowSla({
      lastActivityAt: hoursAgo(2),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });

    expect(renderSlaCompactIndicator(breach, translate)).toContain('data-lucide="flame"');
    expect(renderSlaCompactIndicator(onTrack, translate)).toContain('data-lucide="clock"');
  });

  it('sorts by SLA urgency: breaches by longest overrun desc, then remaining by ratio desc', () => {
    const items = [
      {
        id: 'B',
        sla: evaluateRowSla({
          lastActivityAt: hoursAgo(12),
          nowMs: NOW,
          targetHours: 24,
          warningPercent: 75,
        }),
      },
      {
        id: 'C',
        sla: evaluateRowSla({
          lastActivityAt: hoursAgo(28),
          nowMs: NOW,
          targetHours: 24,
          warningPercent: 75,
        }),
      },
      {
        id: 'A',
        sla: evaluateRowSla({
          lastActivityAt: hoursAgo(40),
          nowMs: NOW,
          targetHours: 24,
          warningPercent: 75,
        }),
      },
    ];
    expect(items.toSorted(compareBySlaUrgency).map((item) => item.id)).toEqual(['A', 'C', 'B']);
  });

  it('renders compact indicator and detail progress card for active SLA statuses', () => {
    expect(renderSlaCompactIndicator(null, translate)).toBe('');
    expect(renderSlaDetailProgress(null, translate)).toBe('');

    const breachSla = evaluateRowSla({
      lastActivityAt: hoursAgo(30),
      nowMs: NOW,
      targetHours: 24,
      warningPercent: 75,
    });
    const compactHtml = renderSlaCompactIndicator(breachSla, translate);
    expect(compactHtml).toContain('data-sla-state="breach"');
    expect(compactHtml).toContain('+6h');
    expect(compactHtml).toContain('width:100%');

    const detailHtml = renderSlaDetailProgress(breachSla, translate);
    expect(detailHtml).toContain('data-sla-state="breach"');
    expect(detailHtml).toContain('+6h');
    expect(detailHtml).toContain('24h');
    expect(detailHtml).toContain('left:75%');
  });
});
