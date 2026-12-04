import { z } from 'zod';

import type { TeamIntelligenceGateway } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type {
  DefectPattern,
  PreventiveAction,
  TeamIntelligence,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const SERVER_LABEL_NAMESPACE = 'teamIntel.';

const cycleTimeSchema = z.object({
  hasEnoughData: z.boolean(),
  slaTargetHours: z.number(),
  totalAverageHours: z.number(),
  phases: z.array(
    z.object({
      key: z.string(),
      averageHours: z.number(),
      sharePercent: z.number(),
      isPrimaryBottleneck: z.boolean(),
    }),
  ),
});

const preventiveActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('snippet'),
    labelKey: z.string(),
    targetRelativePath: z.string(),
    snippet: z.string(),
  }),
  z.object({
    type: z.literal('config-budget'),
    labelKey: z.string(),
    suggestedMaxDiffLines: z.number(),
  }),
]);

const defectPatternSchema = z.object({
  id: z.string(),
  titleKey: z.string(),
  occurrences: z.number(),
  sharePercent: z.number(),
  trend: z.string(),
  affectedScopes: z.array(z.string()),
  averageExtraFixRounds: z.number(),
  applied: z.boolean(),
  preventiveAction: preventiveActionSchema,
});

const knowledgeSiloSchema = z.object({
  scope: z.string(),
  reviewCount: z.number(),
  busFactor: z.number(),
  primaryReviewer: z.string(),
  primarySharePercent: z.number(),
  suggestedCoReviewer: z.string().nullable(),
  pairedCoReviewer: z.string().nullable(),
  hasActivePairing: z.boolean(),
});

const EMPTY_REVIEW_LOAD = { teamMedian: 0, reviewers: [] };

const reviewLoadSchema = z.object({
  teamMedian: z.number(),
  reviewers: z.array(
    z.object({ username: z.string(), reviewsLast7Days: z.number(), isOverloaded: z.boolean() }),
  ),
});

function lenientField<Output>(read: (value: unknown) => Output) {
  return z.unknown().optional().transform(read);
}

const textOrNull = lenientField((value) => (typeof value === 'string' ? value : null));

const contributorSchema = z.object({
  username: z.string(),
  activeDomains: lenientField((value) =>
    Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [],
  ),
  reviewsLast7Days: lenientField((value) => Number(value) || 0),
  isOverloaded: lenientField((value) => value === true),
  primarySiloScope: textOrNull,
  suggestedCoReviewerScope: textOrNull,
});

/** Lenient like legacy `buildTeamViewModel`: missing parts are empty, a malformed entry is an error. */
const teamIntelligenceSchema = z.object({
  projectPath: textOrNull,
  cycleTime: cycleTimeSchema.nullable().optional(),
  defectPatterns: z.array(defectPatternSchema).optional(),
  knowledgeSilos: z.array(knowledgeSiloSchema).optional(),
  reviewLoad: reviewLoadSchema.nullable().optional(),
  contributors: z.array(contributorSchema).optional(),
});

function withoutServerNamespace(labelKey: string): string {
  return labelKey.startsWith(SERVER_LABEL_NAMESPACE)
    ? labelKey.slice(SERVER_LABEL_NAMESPACE.length)
    : labelKey;
}

function toPreventiveAction(action: z.infer<typeof preventiveActionSchema>): PreventiveAction {
  const labelKey = withoutServerNamespace(action.labelKey);
  if (action.type === 'config-budget') {
    return { kind: 'config-budget', labelKey, suggestedMaxDiffLines: action.suggestedMaxDiffLines };
  }
  return {
    kind: 'snippet',
    labelKey,
    targetRelativePath: action.targetRelativePath,
    snippet: action.snippet,
  };
}

function toDefectPattern(pattern: z.infer<typeof defectPatternSchema>): DefectPattern {
  return {
    id: pattern.id,
    titleKey: withoutServerNamespace(pattern.titleKey),
    occurrences: pattern.occurrences,
    sharePercent: pattern.sharePercent,
    trend: pattern.trend,
    affectedScopes: pattern.affectedScopes,
    averageExtraFixRounds: pattern.averageExtraFixRounds,
    applied: pattern.applied,
    preventiveAction: toPreventiveAction(pattern.preventiveAction),
  };
}

export class TeamIntelligenceHttpGateway implements TeamIntelligenceGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchTeamIntelligence(projectPath: string): Promise<TeamIntelligence> {
    const response = await this.httpClient.get(
      `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
    );
    const payload = teamIntelligenceSchema.parse(response.body);
    return {
      projectPath: payload.projectPath,
      cycleTime: payload.cycleTime ?? null,
      defectPatterns: (payload.defectPatterns ?? []).map(toDefectPattern),
      knowledgeSilos: payload.knowledgeSilos ?? [],
      reviewLoad: payload.reviewLoad ?? EMPTY_REVIEW_LOAD,
      contributors: payload.contributors ?? [],
    };
  }
}
