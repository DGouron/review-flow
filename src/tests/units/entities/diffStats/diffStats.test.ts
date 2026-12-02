import { describe, it, expect } from 'vitest';

import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';

describe('DiffStats', () => {
  it('should represent diff statistics with commits count, additions, and deletions', () => {
    const diffStats = new DiffStatsBuilder().build();

    expect(diffStats.commitsCount).toBe(3);
    expect(diffStats.additions).toBe(150);
    expect(diffStats.deletions).toBe(30);
  });

  it('should support zero values for all fields', () => {
    const diffStats = new DiffStatsBuilder()
      .withCommitsCount(0)
      .withAdditions(0)
      .withDeletions(0)
      .build();

    expect(diffStats.commitsCount).toBe(0);
    expect(diffStats.additions).toBe(0);
    expect(diffStats.deletions).toBe(0);
  });

  it('should allow overriding individual fields', () => {
    const diffStats = new DiffStatsBuilder().withAdditions(500).build();

    expect(diffStats.commitsCount).toBe(3);
    expect(diffStats.additions).toBe(500);
    expect(diffStats.deletions).toBe(30);
  });
});
