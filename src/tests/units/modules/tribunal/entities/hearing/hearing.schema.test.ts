import { describe, expect, it } from 'vitest';

import {
  tribunalHearingSnapshotGuard,
  tribunalProjectOverviewGuard,
} from '@/modules/tribunal/entities/hearing/hearing.guard.js';
import { TribunalHearingFactory } from '@/tests/factories/tribunalHearing.factory.js';

describe('tribunal hearing guards', () => {
  it('validates hearing snapshots and project overviews', () => {
    const snapshot = TribunalHearingFactory.createSnapshot();
    const overview = TribunalHearingFactory.createOverview();

    expect(tribunalHearingSnapshotGuard.isValid(snapshot)).toBe(true);
    expect(tribunalProjectOverviewGuard.isValid(overview)).toBe(true);
    expect(tribunalHearingSnapshotGuard.safeParse({ jobId: '' }).success).toBe(false);
  });
});
