import { z } from 'zod';

import type {
  DiffStats,
  SheetReviewEvent,
  TrackedMergeRequest,
} from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import {
  latestReviewOutcome,
  outcomeOfReviewEvent,
} from '@/frontend/shared/quality/reviewOutcome.js';

/** A finite number, or a text holding one; anything else is unknown. */
function numberOf(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function eventTypeOf(value: unknown): SheetReviewEvent['type'] {
  return value === 'review' ? 'review' : 'followup';
}

const count = z.unknown().transform((value) => numberOf(value) ?? 0);
const numberOrNull = z.unknown().transform(numberOf);
const text = z
  .unknown()
  .transform((value) => (value === null || value === undefined ? '' : String(value)));
const textOrNull = z.unknown().transform((value) => (typeof value === 'string' ? value : null));
const filledTextOrNull = z
  .unknown()
  .transform((value) => (typeof value === 'string' && value !== '' ? value : null));
const record = z.record(z.string(), z.unknown());

/** Reads `value` with `schema`, else falls back (a field never fails the whole record). */
function readOr<Output, Fallback>(
  schema: z.ZodType<Output>,
  value: unknown,
  fallback: Fallback,
): Output | Fallback {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

const assigneeSchema = z.unknown().transform((value) =>
  readOr(
    record.transform(
      (assignment) =>
        filledTextOrNull.parse(assignment.displayName) ??
        filledTextOrNull.parse(assignment.username),
    ),
    value,
    null,
  ),
);

const diffStatsSchema: z.ZodType<DiffStats | null> = z
  .unknown()
  .transform((value) =>
    readOr(z.object({ commitsCount: count, additions: count, deletions: count }), value, null),
  );

const reviewEventSchema: z.ZodType<SheetReviewEvent> = record.transform((event) => ({
  type: eventTypeOf(event.type),
  timestamp: textOrNull.parse(event.timestamp),
  blocking: count.parse(event.blocking),
  outcome: outcomeOfReviewEvent(event),
  diffStats: diffStatsSchema.parse(event.diffStats),
}));

const reviewsSchema = z.unknown().transform((value) =>
  readOr(z.array(z.unknown()), value, []).flatMap((review) => {
    const parsed = reviewEventSchema.safeParse(review);
    return parsed.success ? [parsed.data] : [];
  }),
);

/**
 * The one reading of a tracked merge request record: every field falls back on its own (legacy
 * page read them without validation), and a count sent as text reads like the number.
 */
const trackedMergeRequestSchema: z.ZodType<TrackedMergeRequest> = record.transform((fields) => {
  const duration = count.parse(fields.totalDurationMs);
  return {
    id: text.parse(fields.id),
    mrNumber: numberOrNull.parse(fields.mrNumber),
    platform: textOrNull.parse(fields.platform),
    title: text.parse(fields.title),
    url: textOrNull.parse(fields.url),
    project: textOrNull.parse(fields.project),
    assignee: assigneeSchema.parse(fields.assignment),
    sourceBranch: text.parse(fields.sourceBranch),
    targetBranch: text.parse(fields.targetBranch),
    totalReviews: count.parse(fields.totalReviews),
    totalFollowups: count.parse(fields.totalFollowups),
    totalBlocking: count.parse(fields.totalBlocking),
    totalWarnings: count.parse(fields.totalWarnings),
    openThreads: count.parse(fields.openThreads),
    autoFollowup: fields.autoFollowup !== false,
    totalDurationMilliseconds: duration > 0 ? duration : null,
    createdAt: filledTextOrNull.parse(fields.createdAt),
    lastReviewAt: filledTextOrNull.parse(fields.lastReviewAt),
    latestOutcome: latestReviewOutcome(fields.reviews),
    reviews: reviewsSchema.parse(fields.reviews),
  };
});

/** `null` when the value is not a record at all. */
export function parseTrackedMergeRequest(value: unknown): TrackedMergeRequest | null {
  const parsed = trackedMergeRequestSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
