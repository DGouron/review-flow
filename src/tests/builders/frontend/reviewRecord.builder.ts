import type { ReviewRecord } from '@/frontend/modules/stats/entities/statsReport.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewRecordBuilder extends EntityBuilder<Mutable<ReviewRecord>, ReviewRecord> {
  constructor() {
    super({
      timestamp: '2026-11-02T12:00:00.000Z',
      followup: false,
      verdictRecorded: true,
      grade: 'B',
      score: 8,
      blocking: 0,
      warnings: 1,
      suggestions: 2,
      assignedBy: 'alice',
    });
  }

  at(timestamp: string): this {
    this.props.timestamp = timestamp;
    return this;
  }

  graded(grade: QualityGrade | null): this {
    this.props.verdictRecorded = true;
    this.props.grade = grade;
    return this;
  }

  assignedBy(developer: string | null): this {
    this.props.assignedBy = developer;
    return this;
  }

  asFollowup(): this {
    this.props.followup = true;
    return this;
  }

  build(): ReviewRecord {
    return structuredClone(this.props);
  }
}
