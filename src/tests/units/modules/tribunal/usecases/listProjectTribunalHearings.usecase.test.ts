import { describe, expect, it } from 'vitest';

import { ListProjectTribunalHearingsUseCase } from '@/modules/tribunal/usecases/listProjectTribunalHearings.usecase.js';
import { StubTribunalJobSourceGateway } from '@/tests/stubs/tribunalJobSource.stub.js';

describe('ListProjectTribunalHearingsUseCase', () => {
  it('prefers running hearing as defaultJobId and sets hasActiveOrchestratedReview', async () => {
    const gateway = new StubTribunalJobSourceGateway();
    gateway.setProjectData('/repos/app', {
      reviewMode: 'orchestrated',
      providerLabel: 'OpenAI',
      defaultModel: 'gpt-5',
      roleTimeoutMinutes: 15,
      personaOverrides: {},
      hearings: [
        {
          jobId: 'done-1',
          mrNumber: 1,
          platform: 'github',
          projectPath: 'acme/app',
          localPath: '/repos/app',
          worktreePath: null,
          title: 'Old PR',
          url: '',
          sourceBranch: null,
          targetBranch: null,
          status: 'completed',
          startedAt: '2026-11-29T10:00:00Z',
          completedAt: '2026-11-29T10:05:00Z',
          roleSessions: [],
        },
        {
          jobId: 'live-2',
          mrNumber: 2,
          platform: 'github',
          projectPath: 'acme/app',
          localPath: '/repos/app',
          worktreePath: null,
          title: 'Live PR',
          url: '',
          sourceBranch: null,
          targetBranch: null,
          status: 'running',
          startedAt: '2026-11-30T10:00:00Z',
          completedAt: null,
          roleSessions: [],
        },
      ],
    });

    const overview = await new ListProjectTribunalHearingsUseCase({
      jobSourceGateway: gateway,
    }).execute({ localPath: '/repos/app' });

    expect(overview.hasActiveOrchestratedReview).toBe(true);
    expect(overview.defaultJobId).toBe('live-2');
    expect(overview.personas).toHaveLength(7);
  });
});
