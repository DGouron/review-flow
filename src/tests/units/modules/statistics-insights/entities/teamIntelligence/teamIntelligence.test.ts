import { describe, expect, it } from 'vitest';

import {
  extractScopeFromTitle,
  MIN_COMPLETED_PRS_FOR_CYCLE_TIME,
  MIN_SCOPE_REVIEWS_FOR_BUS_FACTOR,
  OVERSIZED_PR_SUGGESTED_BUDGET,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.js';

describe('teamIntelligence domain constants & scope extraction', () => {
  it('exposes spec-defined thresholds', () => {
    expect(MIN_COMPLETED_PRS_FOR_CYCLE_TIME).toBe(3);
    expect(MIN_SCOPE_REVIEWS_FOR_BUS_FACTOR).toBe(5);
    expect(OVERSIZED_PR_SUGGESTED_BUDGET).toBe(600);
  });

  it('extracts lowercase scope from conventional commit titles', () => {
    expect(extractScopeFromTitle('feat(Checkout): add card retry')).toBe('checkout');
    expect(extractScopeFromTitle('fix(auth)!: revoke expired session')).toBe('auth');
    expect(extractScopeFromTitle('chore: bump dependencies')).toBeNull();
    expect(extractScopeFromTitle('Plain title without conventional prefix')).toBeNull();
  });
});
