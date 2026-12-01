import {
  BUG_CATEGORY_KEYS,
  type CategoryBreakdown,
} from '@/modules/statistics-insights/entities/stats/bugCategory.js';
import type {
  ProjectStats,
  ReviewStats,
} from '@/modules/statistics-insights/entities/stats/projectStats.js';
import { formatReviewDuration } from '@/modules/statistics-insights/entities/stats/reviewDuration.format.js';

export type KeyInsightKey = 'codeVolume' | 'reviewVolume' | 'dominantCategory' | 'reviewTime';

export type KeyInsightVariant = 'substantial' | 'lean' | 'up' | 'down' | 'top' | 'dropped' | 'rose';

const TREND_WINDOW = 5;
const MIN_WINDOW_SAMPLES = 3;
const TIME_MIN_RELATIVE_CHANGE = 0.1;
const VOLUME_MIN_RELATIVE_CHANGE = 0.1;
const VOLUME_PERIOD_DAYS = 30;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const SUBSTANTIAL_AVERAGE_LINES = 200;
const PINNED_STRENGTH = Number.POSITIVE_INFINITY;

/**
 * A single key insight derived from recorded stats. `variant` and `facts` are
 * language-neutral so the dashboard words them in the reader's language;
 * `strength` is a ranking weight (larger is more notable) never surfaced to the user.
 */
export interface KeyInsight {
  key: KeyInsightKey;
  variant: KeyInsightVariant;
  facts: Record<string, string | number>;
  strength: number;
}

function percentOf(relativeChange: number): number {
  return Math.round(relativeChange * 100);
}

function countWithin(reviews: ReviewStats[], from: number, to: number): number {
  return reviews.filter((review) => {
    const time = new Date(review.timestamp).getTime();
    return time >= from && time < to;
  }).length;
}

function averageDuration(reviews: ReviewStats[]): number {
  return reviews.reduce((sum, review) => sum + review.duration, 0) / reviews.length;
}

function reviewVolumeInsight(reviews: ReviewStats[], now: Date): KeyInsight | null {
  const nowTime = now.getTime();
  const periodLength = VOLUME_PERIOD_DAYS * MILLISECONDS_PER_DAY;
  const recentStart = nowTime - periodLength;
  const previousStart = recentStart - periodLength;

  const recentCount = countWithin(reviews, recentStart, nowTime + 1);
  const previousCount = countWithin(reviews, previousStart, recentStart);
  if (recentCount < MIN_WINDOW_SAMPLES || previousCount < MIN_WINDOW_SAMPLES) return null;

  const relativeChange = Math.abs(recentCount - previousCount) / previousCount;
  if (relativeChange < VOLUME_MIN_RELATIVE_CHANGE) return null;

  return {
    key: 'reviewVolume',
    variant: recentCount > previousCount ? 'up' : 'down',
    facts: {
      recent: recentCount,
      previous: previousCount,
      changePercent: percentOf(relativeChange),
    },
    strength: relativeChange,
  };
}

function dominantCategoryInsight(breakdown: CategoryBreakdown | null): KeyInsight | null {
  if (breakdown === null) return null;

  const ranked = BUG_CATEGORY_KEYS.map((categoryKey, index) => ({
    categoryKey,
    count: breakdown[categoryKey],
    index,
  })).toSorted((left, right) => right.count - left.count || left.index - right.index);

  const top = ranked[0];
  if (top.count < 1) return null;

  const totalCategorizedBugs = ranked.reduce((sum, entry) => sum + entry.count, 0);

  return {
    key: 'dominantCategory',
    variant: 'top',
    facts: { category: top.categoryKey, count: top.count },
    strength: top.count / totalCategorizedBugs,
  };
}

function reviewTimeInsight(reviews: ReviewStats[]): KeyInsight | null {
  const recent = reviews.slice(-TREND_WINDOW);
  const previous = reviews.slice(-TREND_WINDOW * 2, -TREND_WINDOW);
  if (recent.length < MIN_WINDOW_SAMPLES || previous.length < MIN_WINDOW_SAMPLES) return null;

  const previousAverage = averageDuration(previous);
  if (previousAverage <= 0) return null;

  const recentAverage = averageDuration(recent);
  const relativeChange = Math.abs(recentAverage - previousAverage) / previousAverage;
  if (relativeChange < TIME_MIN_RELATIVE_CHANGE) return null;

  return {
    key: 'reviewTime',
    variant: recentAverage < previousAverage ? 'dropped' : 'rose',
    facts: {
      recent: formatReviewDuration(recentAverage),
      previous: formatReviewDuration(previousAverage),
      changePercent: percentOf(relativeChange),
    },
    strength: relativeChange,
  };
}

function codeVolumeInsight(stats: ProjectStats): KeyInsight | null {
  const totalLines = stats.totalAdditions + stats.totalDeletions;
  const totalCommits = stats.totalCommits ?? 0;
  if (totalLines === 0 && totalCommits === 0) return null;

  const averageLines = Math.round((stats.averageAdditions ?? 0) + (stats.averageDeletions ?? 0));
  const averageCommits = Math.round((stats.averageCommits ?? 0) * 10) / 10;

  return {
    key: 'codeVolume',
    variant: averageLines >= SUBSTANTIAL_AVERAGE_LINES ? 'substantial' : 'lean',
    facts: { lines: totalLines, commits: totalCommits, averageLines, averageCommits },
    strength: PINNED_STRENGTH,
  };
}

/**
 * Derive the ranked key insights from already-recorded project stats. Pure and
 * deterministic — `now` is injected so the helper never reads the wall clock.
 * Candidates that fail their data/threshold gate are omitted. Trend candidates
 * are sorted by `strength` descending; the code-volume assessment is always
 * pinned first when diff data exists. Empty when no candidate qualifies.
 */
export function deriveKeyInsights(stats: ProjectStats, now: Date): KeyInsight[] {
  const trends: KeyInsight[] = [];

  const reviewVolume = reviewVolumeInsight(stats.reviews, now);
  if (reviewVolume !== null) trends.push(reviewVolume);

  const category = dominantCategoryInsight(stats.categoryBreakdown ?? null);
  if (category !== null) trends.push(category);

  const reviewTime = reviewTimeInsight(stats.reviews);
  if (reviewTime !== null) trends.push(reviewTime);

  const ranked = trends.toSorted((left, right) => right.strength - left.strength);

  const codeVolume = codeVolumeInsight(stats);
  return codeVolume !== null ? [codeVolume, ...ranked] : ranked;
}
