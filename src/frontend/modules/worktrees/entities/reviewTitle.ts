/** A review job known to the page: the worktree view names its row after the review title. */
export type ReviewTitle = {
  readonly projectPath: string;
  readonly mrNumber: number;
  readonly title: string;
};

const CONVENTIONAL_TITLE = /^\w+(?:\([^)]+\))?!?:\s*(.+)$/;

/** Legacy `parseConventionalTitle(...).subject`: the subject without its prefix, first letter upper-cased. */
export function conventionalSubject(title: string): string {
  const match = title.match(CONVENTIONAL_TITLE);
  if (!match) return title;
  const subject = match[1];
  return subject.charAt(0).toUpperCase() + subject.slice(1);
}

/** Legacy `worktreeTitleOf`: the subject of the first review on that project and merge request. */
export function worktreeSubject(
  reviews: readonly ReviewTitle[],
  projectPath: string,
  mrNumber: number,
): string | null {
  const review = reviews.find(
    (candidate) => candidate.projectPath === projectPath && candidate.mrNumber === mrNumber,
  );
  return review && review.title ? conventionalSubject(review.title) : null;
}
