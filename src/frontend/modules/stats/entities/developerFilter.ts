import type { ReviewRecord } from '@/frontend/modules/stats/entities/statsReport.js';

/** Chip value that keeps every reviewer in the grade trend. */
export const ALL_DEVELOPERS = 'all';

/** Distinct reviewers who assigned reviews, sorted. */
export function developersOf(reviews: readonly ReviewRecord[]): string[] {
  const developers = reviews.flatMap((review) => (review.assignedBy ? [review.assignedBy] : []));
  return [...new Set(developers)].toSorted();
}

export function reviewsOfDeveloper(
  reviews: readonly ReviewRecord[],
  developer: string,
): readonly ReviewRecord[] {
  if (developer === ALL_DEVELOPERS) return reviews;
  return reviews.filter((review) => review.assignedBy === developer);
}
