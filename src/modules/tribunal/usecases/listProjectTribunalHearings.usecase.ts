import type {
  TribunalHearingSummary,
  TribunalProjectOverview,
} from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import {
  resolveProviderDisplayName,
  resolveRolePersonaRoster,
} from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';
import type { TribunalJobSourceGateway } from '@/modules/tribunal/entities/hearing/tribunalJobSource.gateway.js';

export interface ListProjectTribunalHearingsInput {
  localPath: string;
  now?: Date;
}

export interface ListProjectTribunalHearingsDependencies {
  jobSourceGateway: TribunalJobSourceGateway;
}

export class ListProjectTribunalHearingsUseCase {
  constructor(private readonly deps: ListProjectTribunalHearingsDependencies) {}

  async execute(input: ListProjectTribunalHearingsInput): Promise<TribunalProjectOverview> {
    const sources = await this.deps.jobSourceGateway.listProjectHearings(input.localPath);
    const hearings: TribunalHearingSummary[] = sources.hearings
      .map((hearing) => ({
        jobId: hearing.jobId,
        mrNumber: hearing.mrNumber,
        platform: hearing.platform,
        title: hearing.title,
        url: hearing.url,
        isLive: hearing.status === 'running',
        status: hearing.status,
        startedAt: hearing.startedAt,
        completedAt: hearing.completedAt,
      }))
      .sort((left, right) => {
        if (left.isLive !== right.isLive) return left.isLive ? -1 : 1;
        return right.startedAt.localeCompare(left.startedAt);
      });

    const active = hearings.find((hearing) => hearing.isLive) ?? null;
    const defaultJobId = active?.jobId ?? hearings[0]?.jobId ?? null;

    return {
      projectPath: input.localPath,
      reviewMode: sources.reviewMode,
      providerLabel: resolveProviderDisplayName(sources.providerLabel),
      hasActiveOrchestratedReview: active !== null,
      defaultJobId,
      hearings,
      personas: resolveRolePersonaRoster(sources.personaOverrides),
    };
  }
}
