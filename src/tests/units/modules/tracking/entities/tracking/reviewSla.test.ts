import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REVIEW_SLA_CONFIG,
  DEFAULT_REVIEW_SLA_HOURS,
  DEFAULT_REVIEW_SLA_WARNING_PERCENT,
  MAX_REVIEW_SLA_HOURS,
  MAX_REVIEW_SLA_WARNING_PERCENT,
  MIN_REVIEW_SLA_HOURS,
  MIN_REVIEW_SLA_WARNING_PERCENT,
  REVIEW_SLA_TARGET_HOURS_ERROR,
  REVIEW_SLA_WARNING_PERCENT_ERROR,
  evaluateReviewSla,
  isValidReviewSlaHours,
  isValidReviewSlaWarningPercent,
  lastActivityTimestampOf,
  parseReviewSlaHours,
  parseReviewSlaWarningPercent,
  summarizeProjectSla,
  validateReviewSlaHours,
  validateReviewSlaWarningPercent,
} from '@/modules/tracking/entities/tracking/reviewSla.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function hoursAgo(hours: number): string {
  return new Date(NOW - hours * HOUR_MS).toISOString();
}

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY_MS).toISOString();
}

describe('reviewSla domain entity', () => {
  it('exposes default constants and exact French error messages', () => {
    expect(DEFAULT_REVIEW_SLA_HOURS).toBe(24);
    expect(MIN_REVIEW_SLA_HOURS).toBe(4);
    expect(MAX_REVIEW_SLA_HOURS).toBe(120);
    expect(DEFAULT_REVIEW_SLA_WARNING_PERCENT).toBe(75);
    expect(MIN_REVIEW_SLA_WARNING_PERCENT).toBe(50);
    expect(MAX_REVIEW_SLA_WARNING_PERCENT).toBe(90);
    expect(DEFAULT_REVIEW_SLA_CONFIG).toEqual({ targetHours: 24, warningPercent: 75 });
    expect(REVIEW_SLA_TARGET_HOURS_ERROR).toBe(
      'Le délai SLA doit être compris entre 4 et 120 heures',
    );
    expect(REVIEW_SLA_WARNING_PERCENT_ERROR).toBe(
      "Le seuil d'alerte doit être compris entre 50 % et 90 %",
    );
  });

  describe('SLA hours validation and parsing', () => {
    it('accepts integers between 4 and 120 inclusive', () => {
      expect(isValidReviewSlaHours(4)).toBe(true);
      expect(isValidReviewSlaHours(24)).toBe(true);
      expect(isValidReviewSlaHours(120)).toBe(true);
      expect(validateReviewSlaHours(48)).toEqual({ ok: true });
      expect(parseReviewSlaHours(48)).toBe(48);
    });

    it('rejects out-of-range, decimal, and non-numeric values with exact French error', () => {
      for (const invalid of [2, 3, 121, 200, 12.5, Number.NaN, '24', null, undefined]) {
        expect(isValidReviewSlaHours(invalid)).toBe(false);
        expect(validateReviewSlaHours(invalid)).toEqual({
          ok: false,
          reason: REVIEW_SLA_TARGET_HOURS_ERROR,
        });
      }
      expect(() => parseReviewSlaHours(2)).toThrow(REVIEW_SLA_TARGET_HOURS_ERROR);
      expect(() => parseReviewSlaHours(200)).toThrow(REVIEW_SLA_TARGET_HOURS_ERROR);
    });

    it('returns default hours when parseReviewSlaHours receives null or undefined', () => {
      expect(parseReviewSlaHours(null)).toBe(24);
      expect(parseReviewSlaHours(undefined)).toBe(24);
    });
  });

  describe('warning percent validation and parsing', () => {
    it('accepts integers between 50 and 90 inclusive', () => {
      expect(isValidReviewSlaWarningPercent(50)).toBe(true);
      expect(isValidReviewSlaWarningPercent(75)).toBe(true);
      expect(isValidReviewSlaWarningPercent(90)).toBe(true);
      expect(validateReviewSlaWarningPercent(80)).toEqual({ ok: true });
      expect(parseReviewSlaWarningPercent(80)).toBe(80);
    });

    it('rejects out-of-range, decimal, and non-numeric values with exact French error', () => {
      for (const invalid of [20, 49, 91, 95, 75.5, Number.NaN, '75', null, undefined]) {
        expect(isValidReviewSlaWarningPercent(invalid)).toBe(false);
        expect(validateReviewSlaWarningPercent(invalid)).toEqual({
          ok: false,
          reason: REVIEW_SLA_WARNING_PERCENT_ERROR,
        });
      }
      expect(() => parseReviewSlaWarningPercent(20)).toThrow(REVIEW_SLA_WARNING_PERCENT_ERROR);
      expect(() => parseReviewSlaWarningPercent(95)).toThrow(REVIEW_SLA_WARNING_PERCENT_ERROR);
    });

    it('returns default warning percent when parseReviewSlaWarningPercent receives null or undefined', () => {
      expect(parseReviewSlaWarningPercent(null)).toBe(75);
      expect(parseReviewSlaWarningPercent(undefined)).toBe(75);
    });
  });

  describe('lastActivityTimestampOf', () => {
    it('picks the latest valid ISO timestamp among createdAt, lastPushAt, lastReviewAt, and approvedAt', () => {
      const mr = new TrackedMrBuilder()
        .withCreatedAt(hoursAgo(30))
        .withLastPushAt(hoursAgo(12))
        .withLastReviewAt(hoursAgo(6))
        .withApprovedAt(null)
        .build();
      expect(lastActivityTimestampOf(mr)).toBe(hoursAgo(6));
    });

    it('returns null when no valid timestamp is present', () => {
      expect(
        lastActivityTimestampOf({
          createdAt: 'not-a-date',
          lastPushAt: null,
          lastReviewAt: null,
          approvedAt: null,
        }),
      ).toBeNull();
    });
  });

  describe('evaluateReviewSla', () => {
    it('returns ok below warningPercent', () => {
      const status = evaluateReviewSla({
        lastActivityAt: hoursAgo(10),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(status).toEqual({
        state: 'ok',
        elapsedMs: 10 * HOUR_MS,
        elapsedHours: 10,
        overrunMs: 0,
        overrunHours: 0,
        ratio: 10 / 24,
        percent: 42,
        targetHours: 24,
        warningPercent: 75,
      });
    });

    it('returns warn at exact warningPercent boundary and at exact 100% boundary', () => {
      const atWarning = evaluateReviewSla({
        lastActivityAt: hoursAgo(18),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(atWarning.state).toBe('warn');
      expect(atWarning.percent).toBe(75);
      expect(atWarning.overrunMs).toBe(0);

      const between = evaluateReviewSla({
        lastActivityAt: hoursAgo(20),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(between.state).toBe('warn');
      expect(between.percent).toBe(83);

      const atTarget = evaluateReviewSla({
        lastActivityAt: hoursAgo(24),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(atTarget.state).toBe('warn');
      expect(atTarget.percent).toBe(100);
      expect(atTarget.overrunMs).toBe(0);
    });

    it('returns breach strictly above 100% with exact overrun', () => {
      const justOver = evaluateReviewSla({
        lastActivityAt: new Date(NOW - 24 * HOUR_MS - 1).toISOString(),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(justOver.state).toBe('breach');
      expect(justOver.overrunMs).toBe(1);

      const sixHoursOver = evaluateReviewSla({
        lastActivityAt: hoursAgo(30),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(sixHoursOver.state).toBe('breach');
      expect(sixHoursOver.overrunMs).toBe(6 * HOUR_MS);
      expect(sixHoursOver.overrunHours).toBe(6);
      expect(sixHoursOver.percent).toBe(125);
    });

    it('handles null or future lastActivityAt safely as zero elapsed', () => {
      const missing = evaluateReviewSla({
        lastActivityAt: null,
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(missing.state).toBe('ok');
      expect(missing.elapsedMs).toBe(0);

      const future = evaluateReviewSla({
        lastActivityAt: new Date(NOW + HOUR_MS).toISOString(),
        nowMs: NOW,
        targetHours: 24,
        warningPercent: 75,
      });
      expect(future.state).toBe('ok');
      expect(future.elapsedMs).toBe(0);
    });
  });

  describe('summarizeProjectSla', () => {
    it('counts active non-parked non-dormant MRs and excludes dormant, parked, merged, closed, and approved MRs', () => {
      const mrs = [
        new TrackedMrBuilder()
          .withId('active-breach')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(40))
          .withLastReviewAt(hoursAgo(30))
          .build(),
        new TrackedMrBuilder()
          .withId('active-ok')
          .withState('pending-fix')
          .withCreatedAt(hoursAgo(12))
          .withLastReviewAt(hoursAgo(10))
          .build(),
        new TrackedMrBuilder()
          .withId('active-review')
          .withState('pending-review')
          .withCreatedAt(hoursAgo(26))
          .withLastReviewAt(null)
          .build(),
        new TrackedMrBuilder()
          .withId('dormant-breach')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(45))
          .withLastReviewAt(daysAgo(45))
          .build(),
        new TrackedMrBuilder()
          .withId('parked-breach')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(48))
          .withLastReviewAt(hoursAgo(36))
          .withParkedAt(hoursAgo(2))
          .build(),
        new TrackedMrBuilder()
          .withId('merged-old')
          .withState('merged')
          .withCreatedAt(hoursAgo(50))
          .withLastReviewAt(hoursAgo(40))
          .build(),
        new TrackedMrBuilder()
          .withId('closed-old')
          .withState('closed')
          .withCreatedAt(hoursAgo(50))
          .withLastReviewAt(hoursAgo(40))
          .build(),
        new TrackedMrBuilder()
          .withId('approved-old')
          .withState('approved')
          .withCreatedAt(hoursAgo(50))
          .withLastReviewAt(hoursAgo(40))
          .build(),
      ];

      const summary = summarizeProjectSla({
        mrs,
        nowMs: NOW,
        sla: { targetHours: 24, warningPercent: 75 },
        dormantThresholdDays: 30,
      });

      expect(summary).toEqual({
        activeCount: 3,
        breachCount: 2,
        targetHours: 24,
        warningPercent: 75,
      });
    });

    it('keeps MRs at exact dormant threshold active and excludes those strictly beyond it', () => {
      const mrs = [
        new TrackedMrBuilder()
          .withId('at-boundary')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(30))
          .withLastReviewAt(daysAgo(30))
          .build(),
        new TrackedMrBuilder()
          .withId('past-boundary')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(31))
          .withLastReviewAt(daysAgo(31))
          .build(),
      ];

      const summary = summarizeProjectSla({
        mrs,
        nowMs: NOW,
        sla: { targetHours: 24, warningPercent: 75 },
        dormantThresholdDays: 30,
      });

      expect(summary.activeCount).toBe(1);
      expect(summary.breachCount).toBe(1);
    });
  });
});
