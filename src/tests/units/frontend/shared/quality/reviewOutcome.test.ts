import {
  latestReviewOutcome,
  NO_REVIEW_OUTCOME,
  outcomeOfReviewEvent,
} from '@/frontend/shared/quality/reviewOutcome.js';

describe('review outcome', () => {
  it('reads the recorded verdict and grade', () => {
    expect(outcomeOfReviewEvent({ verdict: 'ready', grade: 'A' })).toEqual({
      verdict: 'ready',
      grade: 'A',
    });
    expect(outcomeOfReviewEvent({ verdict: null, grade: null })).toEqual(NO_REVIEW_OUTCOME);
  });

  it('grades an event older than verdicts through its counts', () => {
    expect(outcomeOfReviewEvent({ score: 7, blocking: 1 })).toEqual({
      verdict: 'changes',
      grade: 'D',
    });
    expect(outcomeOfReviewEvent({ score: 8, warnings: 2 })).toEqual({
      verdict: 'changes',
      grade: 'C',
    });
    expect(outcomeOfReviewEvent({ score: 9, suggestions: 1 })).toEqual({
      verdict: 'ready',
      grade: 'B',
    });
    expect(outcomeOfReviewEvent({ score: 10 })).toEqual({ verdict: 'ready', grade: 'A' });
  });

  it('has no outcome without verdict nor score', () => {
    expect(outcomeOfReviewEvent({ blocking: 2 })).toEqual(NO_REVIEW_OUTCOME);
    expect(outcomeOfReviewEvent('nonsense')).toEqual(NO_REVIEW_OUTCOME);
  });

  it('takes the last review of the list', () => {
    expect(
      latestReviewOutcome([
        { verdict: 'changes', grade: 'D' },
        { verdict: 'ready', grade: 'B' },
      ]),
    ).toEqual({ verdict: 'ready', grade: 'B' });
    expect(latestReviewOutcome([])).toEqual(NO_REVIEW_OUTCOME);
    expect(latestReviewOutcome(undefined)).toEqual(NO_REVIEW_OUTCOME);
  });
});
