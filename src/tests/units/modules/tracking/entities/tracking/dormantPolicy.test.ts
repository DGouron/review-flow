import { describe, expect, it } from 'vitest';

import {
  ALLOWED_DORMANT_THRESHOLD_DAYS,
  DEFAULT_DORMANT_THRESHOLD_DAYS,
  DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE,
  DORMANT_CONCENTRATION_THRESHOLD,
  isDormantThresholdDays,
  parseDormantThresholdDays,
} from '@/modules/tracking/entities/tracking/dormantPolicy.js';

describe('dormantPolicy', () => {
  it('defines allowed threshold values, default threshold, concentration threshold, and failure message', () => {
    expect(ALLOWED_DORMANT_THRESHOLD_DAYS).toEqual([14, 30, 45, 60]);
    expect(DEFAULT_DORMANT_THRESHOLD_DAYS).toBe(30);
    expect(DORMANT_CONCENTRATION_THRESHOLD).toBe(5);
    expect(DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE).toBe(
      'Impossible de fermer certaines pull requests sur la plateforme',
    );
  });

  it('validates allowed dormant threshold days with type guard', () => {
    expect(isDormantThresholdDays(14)).toBe(true);
    expect(isDormantThresholdDays(30)).toBe(true);
    expect(isDormantThresholdDays(45)).toBe(true);
    expect(isDormantThresholdDays(60)).toBe(true);
    expect(isDormantThresholdDays(7)).toBe(false);
    expect(isDormantThresholdDays(31)).toBe(false);
    expect(isDormantThresholdDays('30')).toBe(false);
    expect(isDormantThresholdDays(null)).toBe(false);
  });

  it('parses valid threshold values and returns default when absent', () => {
    expect(parseDormantThresholdDays(undefined)).toBe(30);
    expect(parseDormantThresholdDays(null)).toBe(30);
    expect(parseDormantThresholdDays(14)).toBe(14);
    expect(parseDormantThresholdDays(45)).toBe(45);
    expect(parseDormantThresholdDays(60)).toBe(60);
  });

  it('throws on invalid threshold values', () => {
    expect(() => parseDormantThresholdDays(10)).toThrow(
      'Invalid dormantThresholdDays: must be one of 14, 30, 45, 60',
    );
    expect(() => parseDormantThresholdDays('14')).toThrow(
      'Invalid dormantThresholdDays: must be one of 14, 30, 45, 60',
    );
  });
});
