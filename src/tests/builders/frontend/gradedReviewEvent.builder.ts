import type { GradedReviewEvent, QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class GradedReviewEventBuilder extends EntityBuilder<
  Mutable<GradedReviewEvent>,
  GradedReviewEvent
> {
  constructor() {
    super({
      verdictRecorded: true,
      grade: 'B',
      score: 8,
      blocking: 0,
      warnings: 0,
      suggestions: 2,
    });
  }

  withRecordedGrade(grade: QualityGrade | null): this {
    this.props.verdictRecorded = true;
    this.props.grade = grade;
    return this;
  }

  recordedBeforeVerdicts(): this {
    this.props.verdictRecorded = false;
    this.props.grade = null;
    return this;
  }

  withScore(score: number | null): this {
    this.props.score = score;
    return this;
  }

  withCounts(blocking: number, warnings: number, suggestions: number): this {
    this.props.blocking = blocking;
    this.props.warnings = warnings;
    this.props.suggestions = suggestions;
    return this;
  }

  build(): GradedReviewEvent {
    return structuredClone(this.props);
  }
}
