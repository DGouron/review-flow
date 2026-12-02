import { describe, expect, it } from 'vitest';

import {
  tribunalHearingSnapshotGuard,
  tribunalProjectOverviewGuard,
} from '@/modules/tribunal/entities/hearing/hearing.guard.js';
import {
  TribunalHearingSnapshotBuilder,
  TribunalProjectOverviewBuilder,
} from '@/tests/builders/tribunalHearing.builder.js';

describe('tribunal hearing guards', () => {
  it('validates hearing snapshots and project overviews', () => {
    const snapshot = new TribunalHearingSnapshotBuilder().build();
    const overview = new TribunalProjectOverviewBuilder().build();

    expect(tribunalHearingSnapshotGuard.isValid(snapshot)).toBe(true);
    expect(tribunalProjectOverviewGuard.isValid(overview)).toBe(true);
    expect(tribunalHearingSnapshotGuard.safeParse({ jobId: '' }).success).toBe(false);
  });
});
