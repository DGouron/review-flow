import { describe, expect, it } from 'vitest';

import { latestReviewOutcomeOf } from '@/modules/tracking/entities/tracking/latestReviewOutcome.js';
import type { ReviewEvent } from '@/modules/tracking/entities/tracking/reviewEvent.js';
import { ReviewEventBuilder } from '@/tests/builders/reviewEvent.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

describe('latestReviewOutcomeOf', () => {
  it('has no outcome before any review', () => {
    const mr = new TrackedMrBuilder().withReviews([]).build();

    expect(latestReviewOutcomeOf(mr)).toEqual({ verdict: null, grade: null });
  });

  it('reads the verdict and the grade of the latest review', () => {
    const mr = new TrackedMrBuilder()
      .withReviews([
        new ReviewEventBuilder().withVerdict('changes').withGrade('C').build(),
        new ReviewEventBuilder().withType('followup').withVerdict('ready').withGrade('B').build(),
      ])
      .build();

    expect(latestReviewOutcomeOf(mr)).toEqual({ verdict: 'ready', grade: 'B' });
  });

  it('never falls back to an older review when the latest gave no verdict', () => {
    const mr = new TrackedMrBuilder()
      .withReviews([
        new ReviewEventBuilder().withVerdict('ready').withGrade('A').build(),
        new ReviewEventBuilder().withScore(null).build(),
      ])
      .build();

    expect(latestReviewOutcomeOf(mr)).toEqual({ verdict: null, grade: null });
  });

  it('rebuilds the outcome of a review recorded before verdicts from its counts', () => {
    const legacy: ReviewEvent = new ReviewEventBuilder()
      .withScore(8)
      .withWarnings(1)
      .withSuggestions(2)
      .build();
    delete legacy.verdict;
    delete legacy.grade;
    const mr = new TrackedMrBuilder().withReviews([legacy]).build();

    expect(latestReviewOutcomeOf(mr)).toEqual({ verdict: 'changes', grade: 'C' });
  });

  it('gives no outcome to a review recorded before verdicts without a score', () => {
    const legacy: ReviewEvent = new ReviewEventBuilder().withScore(null).build();
    delete legacy.verdict;
    delete legacy.grade;
    const mr = new TrackedMrBuilder().withReviews([legacy]).build();

    expect(latestReviewOutcomeOf(mr)).toEqual({ verdict: null, grade: null });
  });
});
