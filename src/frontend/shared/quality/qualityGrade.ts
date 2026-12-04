export const QUALITY_GRADES = ['A', 'B', 'C', 'D', 'E'] as const;

export type QualityGrade = (typeof QUALITY_GRADES)[number];

/** Target grade the dashboard shows when the project sets no threshold. */
export const DEFAULT_TARGET_GRADE: QualityGrade = 'B';

/**
 * A recorded review as far as its grade is concerned. Events recorded before verdicts existed
 * (`verdictRecorded: false`) are graded from their finding counts, like the server does.
 */
export type GradedReviewEvent = {
  readonly verdictRecorded: boolean;
  readonly grade: QualityGrade | null;
  readonly score: number | null;
  readonly blocking: number;
  readonly warnings: number;
  readonly suggestions: number;
};

export function parseQualityGrade(value: unknown): QualityGrade | null {
  return QUALITY_GRADES.find((grade) => grade === value) ?? null;
}

/** A → 4 … E → 0. */
export function gradeRank(grade: QualityGrade): number {
  return QUALITY_GRADES.length - 1 - QUALITY_GRADES.indexOf(grade);
}

function gradeFromCounts(event: GradedReviewEvent): QualityGrade {
  if (event.blocking > 0) return 'D';
  if (event.warnings > 0) return 'C';
  return event.suggestions > 0 ? 'B' : 'A';
}

export function gradeOfReviewEvent(event: GradedReviewEvent): QualityGrade | null {
  if (event.verdictRecorded) return event.grade;
  if (event.score === null) return null;
  return gradeFromCounts(event);
}
