import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { gradeOfReviewEvent, parseQualityGrade } from '@/frontend/shared/quality/qualityGrade.js';

export const REVIEW_VERDICTS = ['ready', 'changes', 'stopped', 'incomplete'] as const;

export type ReviewVerdict = (typeof REVIEW_VERDICTS)[number];

/** The verdict and grade of the latest recorded review of a pull request (legacy `latestOutcomeOf`). */
export type ReviewOutcome = {
  readonly verdict: ReviewVerdict | null;
  readonly grade: QualityGrade | null;
};

export const NO_REVIEW_OUTCOME: ReviewOutcome = { verdict: null, grade: null };

function parseVerdict(value: unknown): ReviewVerdict | null {
  return REVIEW_VERDICTS.find((verdict) => verdict === value) ?? null;
}

function countOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function fieldOf(record: object, field: string): unknown {
  return Reflect.get(record, field);
}

/** One recorded review event as the server sends it; events older than verdicts are read through their counts. */
export function outcomeOfReviewEvent(event: unknown): ReviewOutcome {
  if (typeof event !== 'object' || event === null) return NO_REVIEW_OUTCOME;
  const verdictRecorded = fieldOf(event, 'verdict') !== undefined;
  const score = fieldOf(event, 'score');
  const blocking = countOf(fieldOf(event, 'blocking'));
  const warnings = countOf(fieldOf(event, 'warnings'));
  if (!verdictRecorded && typeof score !== 'number') return NO_REVIEW_OUTCOME;
  const grade = gradeOfReviewEvent({
    verdictRecorded,
    grade: parseQualityGrade(fieldOf(event, 'grade')),
    score: typeof score === 'number' ? score : null,
    blocking,
    warnings,
    suggestions: countOf(fieldOf(event, 'suggestions')),
  });
  if (verdictRecorded) return { verdict: parseVerdict(fieldOf(event, 'verdict')), grade };
  return { verdict: blocking > 0 || warnings > 0 ? 'changes' : 'ready', grade };
}

/** The outcome of the last event of a `reviews` list; none when the list is missing or empty. */
export function latestReviewOutcome(reviews: unknown): ReviewOutcome {
  if (!Array.isArray(reviews) || reviews.length === 0) return NO_REVIEW_OUTCOME;
  return outcomeOfReviewEvent(reviews.at(-1));
}
