import type {
  TribunalHearingSnapshot,
  TribunalProjectOverview,
} from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import { resolveRolePersonaRoster } from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class TribunalHearingSnapshotBuilder extends EntityBuilder<
  TribunalHearingSnapshot,
  TribunalHearingSnapshot
> {
  constructor() {
    super({
      jobId: 'gitlab:acme/app:4918',
      mrNumber: 4918,
      platform: 'gitlab',
      projectPath: 'acme/app',
      title: 'feat(checkout): resilient retry',
      url: 'https://gitlab.com/acme/app/-/merge_requests/4918',
      sourceBranch: 'feat/retry',
      targetBranch: 'master',
      isLive: true,
      activePhase: 'audit',
      providerLabel: 'Google Gemini',
      startedAt: '2026-11-30T12:00:00Z',
      completedAt: null,
      totalDurationMs: 120_000,
      totalTokens: 25_000,
      totalCostUsd: 0.08,
      roles: resolveRolePersonaRoster().map((persona) => ({
        role: persona.role,
        persona,
        status:
          persona.role === 'greffe' ? 'done' : persona.role.startsWith('lot:') ? 'running' : 'idle',
        providerLabel: 'Google Gemini',
        modelLabel: 'gemini-2.5-pro',
        durationMs: 30_000,
        totalTokens: 5_000,
        costUsd: 0.02,
        startedAt: '2026-11-30T12:00:00Z',
        latestStatement: null,
      })),
      events: [
        {
          id: 'evt-1',
          timestamp: '2026-11-30T12:00:10Z',
          phase: 'opening',
          sender: 'greffe',
          recipients: ['lot:bugs', 'lot:architecture', 'lot:lisibilite', 'lot:tests'],
          tag: 'DISPATCH',
          text: 'Audience ouverte sur !4918.',
        },
      ],
    });
  }

  withJobId(jobId: TribunalHearingSnapshot['jobId']): this {
    this.props.jobId = jobId;
    return this;
  }

  withMergeRequestNumber(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  closed(): this {
    this.props.isLive = false;
    return this;
  }

  withEvents(events: TribunalHearingSnapshot['events']): this {
    this.props.events = structuredClone(events);
    return this;
  }

  build(): TribunalHearingSnapshot {
    return structuredClone(this.props);
  }
}

export class TribunalProjectOverviewBuilder extends EntityBuilder<
  TribunalProjectOverview,
  TribunalProjectOverview
> {
  constructor() {
    super({
      projectPath: '/repos/acme-app',
      reviewMode: 'orchestrated',
      providerLabel: 'Google Gemini',
      hasActiveOrchestratedReview: true,
      defaultJobId: 'gitlab:acme/app:4918',
      hearings: [
        {
          jobId: 'gitlab:acme/app:4918',
          mrNumber: 4918,
          platform: 'gitlab',
          title: 'feat(checkout): resilient retry',
          url: 'https://gitlab.com/acme/app/-/merge_requests/4918',
          isLive: true,
          status: 'running',
          startedAt: '2026-11-30T12:00:00Z',
          completedAt: null,
        },
      ],
      personas: resolveRolePersonaRoster(),
    });
  }

  inSingleMode(): this {
    this.props.reviewMode = 'single';
    return this;
  }

  withoutActiveReview(): this {
    this.props.hasActiveOrchestratedReview = false;
    return this;
  }

  withNoHearings(): this {
    this.props.hearings = [];
    this.props.defaultJobId = null;
    return this;
  }

  withHearing(hearing: TribunalProjectOverview['hearings'][number]): this {
    this.props.hearings = [...this.props.hearings, structuredClone(hearing)];
    return this;
  }

  build(): TribunalProjectOverview {
    return structuredClone(this.props);
  }
}
