import { describe, it, expect } from 'vitest';

import {
  parseDeveloperInsight,
  safeParseDeveloperInsight,
  isValidDeveloperInsight,
} from '@/modules/statistics-insights/entities/insight/developerInsight.guard.js';
import { DeveloperInsightBuilder } from '@/tests/builders/developerInsight.builder.js';

describe('parseDeveloperInsight', () => {
  it('returns the parsed insight for valid data', () => {
    const valid = new DeveloperInsightBuilder().build();

    const result = parseDeveloperInsight(valid);

    expect(result).toEqual(valid);
  });

  it('throws for invalid data', () => {
    const invalid = new DeveloperInsightBuilder().withDeveloperName('').build();

    expect(() => parseDeveloperInsight(invalid)).toThrow('[developerInsight]');
  });
});

describe('safeParseDeveloperInsight', () => {
  it('succeeds for valid data', () => {
    const valid = new DeveloperInsightBuilder().build();

    const result = safeParseDeveloperInsight(valid);

    expect(result.success).toBe(true);
  });

  it('fails for an out-of-range overallLevel', () => {
    const invalid = new DeveloperInsightBuilder().withOverallLevel(11).build();

    const result = safeParseDeveloperInsight(invalid);

    expect(result.success).toBe(false);
  });

  it('fails when a required field is missing', () => {
    const result = safeParseDeveloperInsight({ developerName: 'alice' });

    expect(result.success).toBe(false);
  });
});

describe('isValidDeveloperInsight', () => {
  it('returns true for valid data', () => {
    const valid = new DeveloperInsightBuilder().build();

    expect(isValidDeveloperInsight(valid)).toBe(true);
  });

  it('returns true when topPriority is null', () => {
    const valid = new DeveloperInsightBuilder().withTopPriority(null).build();

    expect(isValidDeveloperInsight(valid)).toBe(true);
  });

  it('returns false for a non-object', () => {
    expect(isValidDeveloperInsight(null)).toBe(false);
    expect(isValidDeveloperInsight('alice')).toBe(false);
  });

  it('returns false for a negative reviewCount', () => {
    const invalid = new DeveloperInsightBuilder().withReviewCount(-1).build();

    expect(isValidDeveloperInsight(invalid)).toBe(false);
  });
});
