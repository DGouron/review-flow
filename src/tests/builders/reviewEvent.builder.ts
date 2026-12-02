import type { ReviewEvent } from '@/modules/tracking/entities/tracking/reviewEvent.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewEventBuilder extends EntityBuilder<ReviewEvent, ReviewEvent> {
  constructor() {
    super({
      type: 'review',
      timestamp: '2026-11-25T10:00:00Z',
      durationMs: 1000,
      score: null,
      blocking: 0,
      warnings: 0,
      suggestions: 0,
      threadsClosed: 0,
      threadsOpened: 0,
      diffStats: null,
      verdict: null,
      grade: null,
    });
  }

  withType(type: ReviewEvent['type']): this {
    this.props.type = type;
    return this;
  }

  withTimestamp(timestamp: ReviewEvent['timestamp']): this {
    this.props.timestamp = timestamp;
    return this;
  }

  withScore(score: ReviewEvent['score']): this {
    this.props.score = score;
    return this;
  }

  withBlocking(blocking: ReviewEvent['blocking']): this {
    this.props.blocking = blocking;
    return this;
  }

  withWarnings(warnings: ReviewEvent['warnings']): this {
    this.props.warnings = warnings;
    return this;
  }

  withSuggestions(suggestions: ReviewEvent['suggestions']): this {
    this.props.suggestions = suggestions;
    return this;
  }

  withVerdict(verdict: ReviewEvent['verdict']): this {
    this.props.verdict = verdict;
    return this;
  }

  withGrade(grade: ReviewEvent['grade']): this {
    this.props.grade = grade;
    return this;
  }

  build(): ReviewEvent {
    return structuredClone(this.props);
  }
}
