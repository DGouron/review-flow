import { describe, it, expect } from 'vitest';

import { jobRecordGuard } from '@/modules/review-execution/entities/job/jobRecord.guard.js';
import { JobRecordBuilder } from '@/tests/builders/jobRecord.builder.js';

describe('jobRecordGuard', () => {
  it('accepts a valid record', () => {
    const result = jobRecordGuard.safeParse(new JobRecordBuilder().build());

    expect(result.success).toBe(true);
  });

  it('rejects a record with negative durationMs', () => {
    const invalid = new JobRecordBuilder().withDurationMs(-1).build();

    const result = jobRecordGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it('rejects a record with an unknown status', () => {
    const invalid = { ...new JobRecordBuilder().build(), status: 'unknown' };

    const result = jobRecordGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it('rejects a record with a missing jobId', () => {
    const invalid = { ...new JobRecordBuilder().build(), jobId: '' };

    const result = jobRecordGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it('accepts a record with exitReason set to null', () => {
    const result = jobRecordGuard.safeParse(new JobRecordBuilder().withExitReason(null).build());

    expect(result.success).toBe(true);
  });

  it('accepts a record with exitReason set to a string', () => {
    const result = jobRecordGuard.safeParse(
      new JobRecordBuilder().withExitReason('claude exit code 1').build(),
    );

    expect(result.success).toBe(true);
  });

  it('rejects a record where exitReason is missing', () => {
    const { exitReason: _ignored, ...withoutExitReason } = new JobRecordBuilder().build();

    const result = jobRecordGuard.safeParse(withoutExitReason);

    expect(result.success).toBe(false);
  });

  it('rejects a record with a non ISO-8601 completedAt', () => {
    const invalid = new JobRecordBuilder().withCompletedAt('yesterday').build();

    const result = jobRecordGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it('rejects a record with a non ISO-8601 startedAt', () => {
    const invalid = new JobRecordBuilder().withStartedAt('2026-05-25').build();

    const result = jobRecordGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });
});
