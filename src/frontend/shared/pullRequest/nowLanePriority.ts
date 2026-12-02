import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { gradeRank } from '@/frontend/shared/quality/qualityGrade.js';

/** What the now-lane ranking reads of a pull request waiting for a fix (legacy `priority.js`). */
export type PriorityCandidate = {
  readonly id: string;
  readonly mrNumber: number | null;
  readonly openThreads: number;
  readonly grade: QualityGrade | null;
  readonly lastReviewAt: string | null;
  readonly createdAt: string | null;
};

const HOUR_MILLISECONDS = 60 * 60 * 1000;
const NO_REFERENCE = Number.MAX_SAFE_INTEGER;

function referenceTimestamp(candidate: PriorityCandidate): number {
  const preferredDate = candidate.lastReviewAt ?? candidate.createdAt ?? '';
  const parsed = preferredDate ? Date.parse(preferredDate) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : NO_REFERENCE;
}

function urgencyScore(
  candidate: PriorityCandidate,
  targetGrade: QualityGrade,
  nowMilliseconds: number,
): number {
  const reference = referenceTimestamp(candidate);
  const ageHours =
    reference === NO_REFERENCE ? 0 : Math.max(0, (nowMilliseconds - reference) / HOUR_MILLISECONDS);
  const qualityGap =
    candidate.grade === null ? 2 : Math.max(0, gradeRank(targetGrade) - gradeRank(candidate.grade));
  return candidate.openThreads * 12 + qualityGap * 6 + Math.min(12, ageHours * 0.2);
}

/** Most urgent first: open threads, quality gap to the target grade, then age; ties by date, number, id. */
export function rankForNowLane<Candidate extends PriorityCandidate>(
  candidates: readonly Candidate[],
  targetGrade: QualityGrade,
  nowMilliseconds: number,
): Candidate[] {
  return candidates.toSorted((left, right) => {
    const scoreDifference =
      urgencyScore(right, targetGrade, nowMilliseconds) -
      urgencyScore(left, targetGrade, nowMilliseconds);
    if (scoreDifference !== 0) return scoreDifference;
    const timestampDifference = referenceTimestamp(left) - referenceTimestamp(right);
    if (timestampDifference !== 0) return timestampDifference;
    const numberDifference =
      (left.mrNumber ?? Number.MAX_SAFE_INTEGER) - (right.mrNumber ?? Number.MAX_SAFE_INTEGER);
    if (numberDifference !== 0) return numberDifference;
    return left.id.localeCompare(right.id);
  });
}
