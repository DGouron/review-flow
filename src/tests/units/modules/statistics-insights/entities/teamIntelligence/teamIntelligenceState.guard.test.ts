import { describe, expect, it } from 'vitest';

import { teamIntelligenceStateGuard } from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.guard.js';

describe('teamIntelligenceStateGuard', () => {
  it('validates a well-formed persisted state', () => {
    const valid = {
      coReviewerPairings: { checkout: 'hugo' },
      appliedPatternIds: ['oversized-pr'],
      updatedAt: '2026-11-30T12:00:00.000Z',
    };

    expect(teamIntelligenceStateGuard.isValid(valid)).toBe(true);
    expect(teamIntelligenceStateGuard.parse(valid)).toEqual(valid);
  });

  it('rejects malformed payloads', () => {
    expect(teamIntelligenceStateGuard.safeParse({ coReviewerPairings: 'bad' }).success).toBe(false);
  });
});
