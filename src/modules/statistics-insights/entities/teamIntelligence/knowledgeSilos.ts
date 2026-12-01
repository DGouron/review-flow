import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import {
  BUS_FACTOR_COVERAGE_PERCENT,
  extractScopeFromTitle,
  MIN_SCOPE_REVIEWS_FOR_BUS_FACTOR,
  OVERLOAD_MEDIAN_MULTIPLIER,
  OVERLOAD_MIN_REVIEWS,
  REVIEW_LOAD_WINDOW_DAYS,
  TEAM_INTELLIGENCE_WINDOW_DAYS,
  type ContributorSupportProfile,
  type KnowledgeSilo,
  type ReviewerLoadEntry,
  type ReviewLoadSummary,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';

const DAY_MS = 86_400_000;

export interface ReviewLoadInput {
  reviews: readonly ReviewStats[];
  mrs: readonly TrackedMr[];
  now: Date;
}

export interface KnowledgeSilosInput {
  reviews: readonly ReviewStats[];
  mrs: readonly TrackedMr[];
  pairings: Record<string, string>;
  reviewLoad: ReviewLoadSummary;
  now: Date;
}

export interface ContributorProfilesInput {
  reviews: readonly ReviewStats[];
  mrs: readonly TrackedMr[];
  reviewLoad: ReviewLoadSummary;
  silos: readonly KnowledgeSilo[];
  now: Date;
}

function normalizeUsername(value: string | null | undefined): string | null {
  const trimmed = value?.trim().replace(/^@/, '') ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

function reviewerOf(review: ReviewStats, mrByNumber: Map<number, TrackedMr>): string | null {
  const assigned = normalizeUsername(review.assignedBy);
  if (assigned !== null) return assigned;
  return normalizeUsername(mrByNumber.get(review.mrNumber)?.assignment.username);
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }
  return Math.round(((sorted[middle - 1] + sorted[middle]) / 2) * 10) / 10;
}

export function computeReviewLoad(input: ReviewLoadInput): ReviewLoadSummary {
  const nowMs = input.now.getTime();
  const windowStartMs = nowMs - REVIEW_LOAD_WINDOW_DAYS * DAY_MS;
  const mrByNumber = new Map<number, TrackedMr>(input.mrs.map((mr) => [mr.mrNumber, mr]));
  const counts = new Map<string, number>();

  for (const review of input.reviews) {
    const timestampMs = Date.parse(review.timestamp);
    if (Number.isNaN(timestampMs) || timestampMs < windowStartMs || timestampMs > nowMs) continue;
    const reviewer = reviewerOf(review, mrByNumber);
    if (reviewer === null) continue;
    counts.set(reviewer, (counts.get(reviewer) ?? 0) + 1);
  }

  const totalReviews = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const teamMedian = computeMedian([...counts.values()]);

  const reviewers: ReviewerLoadEntry[] = [...counts.entries()]
    .map(([username, reviewsLast7Days]) => ({
      username,
      reviewsLast7Days,
      sharePercent: totalReviews > 0 ? Math.round((reviewsLast7Days / totalReviews) * 100) : 0,
      isOverloaded:
        reviewsLast7Days >= OVERLOAD_MIN_REVIEWS &&
        (teamMedian === 0 || reviewsLast7Days >= OVERLOAD_MEDIAN_MULTIPLIER * teamMedian),
    }))
    .sort(
      (left, right) =>
        right.reviewsLast7Days - left.reviewsLast7Days ||
        left.username.localeCompare(right.username),
    );

  return {
    windowDays: REVIEW_LOAD_WINDOW_DAYS,
    totalReviews,
    teamMedian,
    reviewers,
  };
}

function calculateBusFactor(reviewerCounts: readonly [string, number][], total: number): number {
  let cumulative = 0;
  let count = 0;
  for (const [, reviews] of reviewerCounts) {
    cumulative += reviews;
    count += 1;
    if (cumulative * 100 >= total * BUS_FACTOR_COVERAGE_PERCENT) {
      return count;
    }
  }
  return count;
}

function pickSuggestedCoReviewer(
  primaryReviewer: string,
  candidates: readonly string[],
  loadByUser: Map<string, number>,
): string | null {
  const filtered = candidates.filter((candidate) => candidate !== primaryReviewer);
  if (filtered.length === 0) return null;
  const sorted = [...filtered].sort((left, right) => {
    const loadDiff = (loadByUser.get(left) ?? 0) - (loadByUser.get(right) ?? 0);
    return loadDiff !== 0 ? loadDiff : left.localeCompare(right);
  });
  return sorted[0] ?? null;
}

export function computeKnowledgeSilos(input: KnowledgeSilosInput): KnowledgeSilo[] {
  const nowMs = input.now.getTime();
  const windowStartMs = nowMs - TEAM_INTELLIGENCE_WINDOW_DAYS * DAY_MS;
  const mrByNumber = new Map<number, TrackedMr>(input.mrs.map((mr) => [mr.mrNumber, mr]));
  const scopeReviewerCounts = new Map<string, Map<string, number>>();
  const activeReviewers = new Set<string>(
    input.reviewLoad.reviewers.map((entry) => entry.username),
  );

  for (const review of input.reviews) {
    const timestampMs = Date.parse(review.timestamp);
    if (Number.isNaN(timestampMs) || timestampMs < windowStartMs || timestampMs > nowMs) continue;
    const reviewer = reviewerOf(review, mrByNumber);
    if (reviewer === null) continue;
    activeReviewers.add(reviewer);

    const mr = mrByNumber.get(review.mrNumber);
    const scope = mr ? extractScopeFromTitle(mr.title) : null;
    if (scope === null) continue;

    const perReviewer = scopeReviewerCounts.get(scope) ?? new Map<string, number>();
    perReviewer.set(reviewer, (perReviewer.get(reviewer) ?? 0) + 1);
    scopeReviewerCounts.set(scope, perReviewer);
  }

  const loadByUser = new Map<string, number>(
    input.reviewLoad.reviewers.map((entry) => [entry.username, entry.reviewsLast7Days]),
  );
  const candidatePool = [...activeReviewers];
  const silos: KnowledgeSilo[] = [];

  for (const [scope, counts] of scopeReviewerCounts.entries()) {
    const sortedReviewers = [...counts.entries()].sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
    );
    const total = sortedReviewers.reduce((sum, [, count]) => sum + count, 0);
    if (total < MIN_SCOPE_REVIEWS_FOR_BUS_FACTOR) continue;

    const busFactor = calculateBusFactor(sortedReviewers, total);
    if (busFactor !== 1) continue;

    const [primaryReviewer, primaryCount] = sortedReviewers[0];
    const pairedCoReviewer = normalizeUsername(input.pairings[scope]);
    silos.push({
      scope,
      reviewCount: total,
      busFactor,
      primaryReviewer,
      primarySharePercent: Math.round((primaryCount / total) * 100),
      suggestedCoReviewer: pickSuggestedCoReviewer(primaryReviewer, candidatePool, loadByUser),
      pairedCoReviewer,
      hasActivePairing: pairedCoReviewer !== null,
    });
  }

  return silos.sort(
    (left, right) => right.reviewCount - left.reviewCount || left.scope.localeCompare(right.scope),
  );
}

export function buildContributorProfiles(
  input: ContributorProfilesInput,
): ContributorSupportProfile[] {
  const nowMs = input.now.getTime();
  const windowStartMs = nowMs - TEAM_INTELLIGENCE_WINDOW_DAYS * DAY_MS;
  const domainsByUser = new Map<string, Set<string>>();
  const loadByUser = new Map<string, ReviewerLoadEntry>(
    input.reviewLoad.reviewers.map((entry) => [entry.username, entry]),
  );

  const registerUser = (username: string | null, scope: string | null): void => {
    if (username === null) return;
    const domains = domainsByUser.get(username) ?? new Set<string>();
    if (scope !== null) domains.add(scope);
    domainsByUser.set(username, domains);
  };

  for (const entry of input.reviewLoad.reviewers) {
    registerUser(entry.username, null);
  }

  for (const mr of input.mrs) {
    const scope = extractScopeFromTitle(mr.title);
    const createdMs = Date.parse(mr.createdAt);
    const inWindow = !Number.isNaN(createdMs) && createdMs >= windowStartMs && createdMs <= nowMs;
    const authorName = normalizeUsername(mr.author?.username);
    registerUser(authorName, inWindow ? scope : null);
    registerUser(normalizeUsername(mr.assignment.username), inWindow ? scope : null);
  }

  const primarySiloByUser = new Map<string, string>();
  const suggestedCoReviewerByUser = new Map<string, string>();
  for (const silo of input.silos) {
    if (!primarySiloByUser.has(silo.primaryReviewer)) {
      primarySiloByUser.set(silo.primaryReviewer, silo.scope);
    }
    if (
      !silo.hasActivePairing &&
      silo.suggestedCoReviewer !== null &&
      !suggestedCoReviewerByUser.has(silo.suggestedCoReviewer)
    ) {
      suggestedCoReviewerByUser.set(silo.suggestedCoReviewer, silo.scope);
    }
  }

  return [...domainsByUser.entries()]
    .map(([username, domains]): ContributorSupportProfile => {
      const load = loadByUser.get(username);
      return {
        username,
        activeDomains: [...domains].sort(),
        reviewsLast7Days: load?.reviewsLast7Days ?? 0,
        isOverloaded: load?.isOverloaded ?? false,
        primarySiloScope: primarySiloByUser.get(username) ?? null,
        suggestedCoReviewerScope: suggestedCoReviewerByUser.get(username) ?? null,
      };
    })
    .sort((left, right) => left.username.localeCompare(right.username));
}
