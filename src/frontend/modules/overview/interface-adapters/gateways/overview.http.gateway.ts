import { z } from 'zod';

import type { OverviewGateway } from '@/frontend/modules/overview/entities/overview.gateway.js';
import type { Overview, OverviewSection } from '@/frontend/modules/overview/entities/overview.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const NO_ACTIVE_REVIEW = 'Aucune review en cours';
const NO_PROJECT = 'Aucun projet configuré';
const NO_RECENT_REVIEW = 'Aucune review récente';

const activeReviewSchema = z.object({
  jobId: z.string(),
  projectName: z.string(),
  mrPrefix: z.string(),
  mrNumber: z.union([z.number(), z.string()]),
  mrUrl: z.string(),
  elapsedLabel: z.string(),
});

const projectCardSchema = z.object({
  projectName: z.string(),
  projectPath: z.string(),
  platform: z.string(),
  totalReviews: z.number(),
  readyRateLabel: z.string(),
  sparklinePoints: z.array(z.number()),
  externalLink: z.string().optional(),
});

const recentReviewSchema = z.object({
  filename: z.string(),
  projectName: z.string(),
  mrPrefix: z.string(),
  mrNumber: z.union([z.number(), z.string()]),
  title: z.string(),
});

const sectionSchema = z.object({ items: z.unknown(), emptyMessage: z.string().optional() });

function readSection<Item>(
  value: unknown,
  itemSchema: z.ZodType<Item>,
  defaultEmptyMessage: string,
): OverviewSection<Item> {
  const section = sectionSchema.safeParse(value);
  if (!section.success) return { items: [], emptyMessage: defaultEmptyMessage };
  const items = z.array(itemSchema).safeParse(section.data.items);
  return {
    items: items.success ? items.data : [],
    emptyMessage: section.data.emptyMessage ?? defaultEmptyMessage,
  };
}

function withItems<From, To>(
  section: OverviewSection<From>,
  toItem: (item: From) => To,
): OverviewSection<To> {
  return { items: section.items.map(toItem), emptyMessage: section.emptyMessage };
}

function numbered<Review extends { mrNumber: number | string }>(review: Review) {
  return { ...review, mrNumber: String(review.mrNumber) };
}

function sectionsOf(body: unknown): Readonly<Record<string, unknown>> {
  const sections = z.record(z.string(), z.unknown()).safeParse(body);
  return sections.success ? sections.data : {};
}

/** Legacy `renderOverviewHtml` tolerance: a missing or malformed section reads as empty. */
export class OverviewHttpGateway implements OverviewGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchOverview(): Promise<Overview> {
    const response = await this.httpClient.get('/api/overview');
    if (typeof response.body === 'string') throw new Error('Overview answer is not JSON');
    const body = sectionsOf(response.body);
    return {
      activeReviews: withItems(
        readSection(body.activeReviews, activeReviewSchema, NO_ACTIVE_REVIEW),
        numbered,
      ),
      projectCards: withItems(
        readSection(body.projectCards, projectCardSchema, NO_PROJECT),
        (card) => ({
          ...card,
          externalLink: card.externalLink ?? null,
        }),
      ),
      recentReviews: withItems(
        readSection(body.recentReviewsFeed, recentReviewSchema, NO_RECENT_REVIEW),
        numbered,
      ),
    };
  }
}
