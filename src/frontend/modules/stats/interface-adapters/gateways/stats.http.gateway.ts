import { z } from 'zod';

import type { StatsGateway } from '@/frontend/modules/stats/entities/stats.gateway.js';
import type { StatsProject } from '@/frontend/modules/stats/entities/statsProject.js';
import type {
  ReviewRecord,
  StatsReport,
  StatsSummary,
} from '@/frontend/modules/stats/entities/statsReport.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import { parseQualityGrade } from '@/frontend/shared/quality/qualityGrade.js';

const trendSchema = z.enum(['up', 'down', 'stable']);

const summarySchema = z.object({
  totalReviews: z.number(),
  totalTime: z.string(),
  averageTime: z.string(),
  readyRate: z.string(),
  grades: z.object({ A: z.number(), B: z.number(), C: z.number(), D: z.number(), E: z.number() }),
  totalBlocking: z.number(),
  totalWarnings: z.number(),
  bugsDetected: z.number(),
  totalAdditions: z.number(),
  totalDeletions: z.number(),
  totalCommits: z.number(),
  averageAdditions: z.string(),
  averageDeletions: z.string(),
  averageCommits: z.string(),
  totalLinesReviewed: z.number(),
  period: z.object({ from: z.string(), to: z.string(), days: z.number() }).nullable(),
  trend: z.object({ readiness: trendSchema, blocking: trendSchema }),
});

const reviewSchema = z.object({
  timestamp: z.string(),
  type: z.string().optional(),
  assignedBy: z.string().optional(),
  verdict: z.string().nullable().optional(),
  grade: z.string().nullable().optional(),
  score: z.number().nullable().optional(),
  blocking: z.number().optional(),
  warnings: z.number().optional(),
  suggestions: z.number().optional(),
});

const reportSchema = z.object({
  summary: summarySchema,
  stats: z.object({ reviews: z.array(reviewSchema) }).nullish(),
  bugsByCategory: z
    .object({
      isEmpty: z.boolean().optional(),
      bars: z.array(z.object({ categoryKey: z.string(), count: z.number() })).optional(),
    })
    .nullish(),
  analyticsHeader: z
    .object({
      isEmpty: z.boolean(),
      reviewsPerMonth: z.array(z.object({ month: z.string(), count: z.number() })),
    })
    .nullish(),
  keyInsights: z
    .object({
      cards: z
        .array(
          z.object({
            key: z.string(),
            variant: z.string(),
            facts: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
          }),
        )
        .optional(),
    })
    .nullish(),
});

const projectsSchema = z.object({
  projects: z.array(z.object({ project: z.string(), path: z.string() })).nullish(),
});

const summaryPresenceSchema = z.object({ summary: z.unknown().optional() });

type ApiReview = z.infer<typeof reviewSchema>;
type ApiReport = z.infer<typeof reportSchema>;

function toReviewRecord(review: ApiReview): ReviewRecord {
  return {
    timestamp: review.timestamp,
    followup: review.type === 'followup',
    assignedBy: review.assignedBy ?? null,
    verdictRecorded: review.verdict !== undefined,
    grade: parseQualityGrade(review.grade ?? null),
    score: review.score ?? null,
    blocking: review.blocking ?? 0,
    warnings: review.warnings ?? 0,
    suggestions: review.suggestions ?? 0,
  };
}

function toStatsReport(payload: ApiReport): StatsReport {
  const summary: StatsSummary = payload.summary;
  return {
    summary,
    reviews: (payload.stats?.reviews ?? []).map(toReviewRecord),
    bugsByCategory: payload.bugsByCategory
      ? {
          isEmpty: payload.bugsByCategory.isEmpty ?? false,
          bars: payload.bugsByCategory.bars ?? [],
        }
      : { isEmpty: true, bars: [] },
    keyInsights: (payload.keyInsights?.cards ?? []).map((card) => ({
      key: card.key,
      variant: card.variant,
      facts: card.facts ?? {},
    })),
    reviewsPerMonth: payload.analyticsHeader
      ? {
          isEmpty: payload.analyticsHeader.isEmpty,
          months: payload.analyticsHeader.reviewsPerMonth,
        }
      : null,
  };
}

/** `/api/stats` (projects), `/api/stats?path=` (report) and `/api/stats/recalculate`. */
export class StatsHttpGateway implements StatsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchProjects(): Promise<readonly StatsProject[]> {
    const response = await this.httpClient.get('/api/stats');
    const payload = projectsSchema.parse(response.body);
    return (payload.projects ?? []).map((project) => ({
      name: project.project,
      path: project.path,
    }));
  }

  async fetchReport(projectPath: string): Promise<StatsReport | null> {
    const response = await this.httpClient.get(
      `/api/stats?path=${encodeURIComponent(projectPath)}`,
    );
    if (!summaryPresenceSchema.parse(response.body).summary) return null;
    return toStatsReport(reportSchema.parse(response.body));
  }

  async requestRecalculation(projectPath: string): Promise<void> {
    const response = await this.httpClient.send('POST', '/api/stats/recalculate', {
      path: projectPath,
      backfill: true,
    });
    if (!response.ok) {
      throw new Error(`Stats recalculation failed with status ${response.status}`);
    }
  }
}
