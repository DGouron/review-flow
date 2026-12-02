import type { JobRecord } from '@/modules/review-execution/entities/job/jobRecord.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class JobRecordBuilder extends EntityBuilder<JobRecord, JobRecord> {
  constructor() {
    super({
      jobId: 'gitlab:test-org/test-project:42',
      platform: 'gitlab',
      projectPath: 'test-org/test-project',
      mergeRequestId: 42,
      jobType: 'review',
      startedAt: '2026-05-25T10:00:00.000Z',
      completedAt: '2026-05-25T10:05:00.000Z',
      durationMs: 300000,
      status: 'success',
      exitReason: null,
    });
  }

  withJobId(jobId: JobRecord['jobId']): this {
    this.props.jobId = jobId;
    return this;
  }

  withStartedAt(startedAt: JobRecord['startedAt']): this {
    this.props.startedAt = startedAt;
    return this;
  }

  withCompletedAt(completedAt: JobRecord['completedAt']): this {
    this.props.completedAt = completedAt;
    return this;
  }

  withDurationMs(durationMs: JobRecord['durationMs']): this {
    this.props.durationMs = durationMs;
    return this;
  }

  withExitReason(exitReason: JobRecord['exitReason']): this {
    this.props.exitReason = exitReason;
    return this;
  }

  build(): JobRecord {
    return structuredClone(this.props);
  }
}
