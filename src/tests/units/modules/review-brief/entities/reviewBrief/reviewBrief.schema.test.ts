import { describe, expect, it } from 'vitest';

import {
  reviewBriefGuard,
  reviewBriefModelOutputGuard,
} from '@/modules/review-brief/entities/reviewBrief/reviewBrief.guard.js';
import {
  ReviewBriefBuilder,
  ReviewBriefModelOutputBuilder,
} from '@/tests/builders/reviewBrief.builder.js';

describe('reviewBriefModelOutputGuard', () => {
  it('accepts a complete model output', () => {
    expect(reviewBriefModelOutputGuard.isValid(new ReviewBriefModelOutputBuilder().build())).toBe(
      true,
    );
  });

  it('rejects an empty what', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(new ReviewBriefModelOutputBuilder().withWhat('').build()),
    ).toBe(false);
  });

  it('rejects a what made only of whitespace', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withWhat('   ').build(),
      ),
    ).toBe(false);
  });

  it('rejects an empty problem', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withProblem('').build(),
      ),
    ).toBe(false);
  });

  it('rejects zero risks', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withRisks([]).build(),
      ),
    ).toBe(false);
  });

  it('rejects four risks', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withRisks(['a', 'b', 'c', 'd']).build(),
      ),
    ).toBe(false);
  });

  it('accepts three risks', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withRisks(['a', 'b', 'c']).build(),
      ),
    ).toBe(true);
  });

  it('rejects zero items to check', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withToCheck([]).build(),
      ),
    ).toBe(false);
  });

  it('rejects three items to check', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withToCheck(['a', 'b', 'c']).build(),
      ),
    ).toBe(false);
  });

  it('accepts no areas', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withAreas([]).build(),
      ),
    ).toBe(true);
  });

  it('rejects six areas', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withAreas(['a', 'b', 'c', 'd', 'e', 'f']).build(),
      ),
    ).toBe(false);
  });

  it('rejects an area longer than sixty characters', () => {
    expect(
      reviewBriefModelOutputGuard.isValid(
        new ReviewBriefModelOutputBuilder().withAreas(['x'.repeat(61)]).build(),
      ),
    ).toBe(false);
  });

  it('trims the strings it accepts', () => {
    const parsed = reviewBriefModelOutputGuard.parse(
      new ReviewBriefModelOutputBuilder().withWhat('  Adds taxes  ').build(),
    );

    expect(parsed.what).toBe('Adds taxes');
  });

  it('drops keys the brief does not know', () => {
    const parsed = reviewBriefModelOutputGuard.parse({
      ...new ReviewBriefModelOutputBuilder().build(),
      size: { additions: 9999, deletions: 0, changedFiles: 1 },
    });

    expect('size' in parsed).toBe(false);
  });
});

describe('reviewBriefGuard', () => {
  it('accepts a complete brief', () => {
    expect(reviewBriefGuard.isValid(new ReviewBriefBuilder().build())).toBe(true);
  });

  it('rejects an empty head sha', () => {
    expect(reviewBriefGuard.isValid(new ReviewBriefBuilder().withHeadSha('').build())).toBe(false);
  });

  it('rejects a generatedAt that is not an ISO date', () => {
    expect(
      reviewBriefGuard.isValid(new ReviewBriefBuilder().withGeneratedAt('yesterday').build()),
    ).toBe(false);
  });

  it('rejects a negative size', () => {
    expect(
      reviewBriefGuard.isValid(
        new ReviewBriefBuilder().withSize({ additions: -1, deletions: 0, changedFiles: 1 }).build(),
      ),
    ).toBe(false);
  });
});
