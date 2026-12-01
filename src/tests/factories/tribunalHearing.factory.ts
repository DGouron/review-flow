import type {
  TribunalHearingSnapshot,
  TribunalProjectOverview,
} from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import { resolveRolePersonaRoster } from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';

export class TribunalHearingFactory {
  static createSnapshot(overrides: Partial<TribunalHearingSnapshot> = {}): TribunalHearingSnapshot {
    const personas = resolveRolePersonaRoster();
    return {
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
      roles: personas.map((persona) => ({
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
      ...overrides,
    };
  }

  static createOverview(overrides: Partial<TribunalProjectOverview> = {}): TribunalProjectOverview {
    return {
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
      ...overrides,
    };
  }
}
