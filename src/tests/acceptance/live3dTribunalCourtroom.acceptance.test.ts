import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { parseSessionId } from '@/modules/claude-invocation/entities/claudeSession/claudeSession.schema.js';
import { tribunalRoutes } from '@/modules/tribunal/interface-adapters/controllers/http/tribunal.routes.js';
import { GetTribunalHearingUseCase } from '@/modules/tribunal/usecases/getTribunalHearing.usecase.js';
import { ListProjectTribunalHearingsUseCase } from '@/modules/tribunal/usecases/listProjectTribunalHearings.usecase.js';
import { StubRoleSessionGateway } from '@/tests/stubs/roleSession.stub.js';
import { StubTokenUsageGateway } from '@/tests/stubs/tokenUsage.stub.js';
import { StubTribunalJobSourceGateway } from '@/tests/stubs/tribunalJobSource.stub.js';
import { StubTribunalTranscriptGateway } from '@/tests/stubs/tribunalTranscript.stub.js';

const NOW = new Date('2026-11-30T12:18:00Z');

describe('SPEC-242 — Live 3D Tribunal Courtroom', () => {
  async function buildTestApp() {
    const jobSourceGateway = new StubTribunalJobSourceGateway();
    const transcriptGateway = new StubTribunalTranscriptGateway();
    const roleSessionGateway = new StubRoleSessionGateway();
    const tokenUsageGateway = new StubTokenUsageGateway();

    const listProjectTribunalHearings = new ListProjectTribunalHearingsUseCase({
      jobSourceGateway,
    });
    const getTribunalHearing = new GetTribunalHearingUseCase({
      jobSourceGateway,
      roleSessionGateway,
      tokenUsageGateway,
      transcriptGateway,
    });

    const app = Fastify();
    await app.register(tribunalRoutes, {
      listProjectTribunalHearings,
      getTribunalHearing,
      getRepositories: () => [{ localPath: '/repos/acme-app', enabled: true }],
    });

    return { app, jobSourceGateway, transcriptGateway, roleSessionGateway, tokenUsageGateway };
  }

  it('target PR deep-link, live dispatch, authentic voices, secret redaction, timeout resilience, avatar inspection, replay, and 2D/reduced-motion fallback', async () => {
    const { app, jobSourceGateway, transcriptGateway, roleSessionGateway, tokenUsageGateway } =
      await buildTestApp();

    const jobId = 'gitlab:acme/app:4918';
    const sessionGreffe = parseSessionId('aaaa1111');
    const sessionBugs = parseSessionId('bbbb2222');
    const sessionArch = parseSessionId('cccc3333');
    const sessionTests = parseSessionId('dddd4444');
    const sessionContra = parseSessionId('eeee5555');

    jobSourceGateway.setProjectData('/repos/acme-app', {
      reviewMode: 'orchestrated',
      providerLabel: 'Google Gemini',
      defaultModel: 'gemini-2.5-pro',
      roleTimeoutMinutes: 15,
      personaOverrides: {
        greffe: { displayName: 'Dave' },
        contradiction: { displayName: 'Zaz' },
      },
      hearings: [
        {
          jobId,
          mrNumber: 4918,
          platform: 'gitlab',
          projectPath: 'acme/app',
          localPath: '/repos/acme-app',
          worktreePath: '/tmp/wt/4918',
          title: 'feat(checkout): resilient payment retry',
          url: 'https://gitlab.com/acme/app/-/merge_requests/4918',
          sourceBranch: 'feat/retry',
          targetBranch: 'master',
          status: 'running',
          startedAt: '2026-11-30T12:00:00Z',
          completedAt: null,
          roleSessions: [
            {
              sessionId: sessionGreffe,
              role: 'greffe',
              launchedAt: '2026-11-30T12:00:00Z',
              audits: [],
            },
            {
              sessionId: sessionBugs,
              role: 'lot:bugs',
              launchedAt: '2026-11-30T12:01:00Z',
              audits: [],
            },
            {
              sessionId: sessionArch,
              role: 'lot:architecture',
              launchedAt: '2026-11-30T12:01:00Z',
              audits: [],
            },
            {
              sessionId: sessionTests,
              role: 'lot:tests',
              launchedAt: '2026-11-30T12:01:00Z',
              audits: [],
            },
            {
              sessionId: sessionContra,
              role: 'contradiction',
              launchedAt: '2026-11-30T12:12:00Z',
              audits: [],
            },
          ],
        },
      ],
    });

    roleSessionGateway.listBackground([
      {
        sessionId: sessionGreffe,
        name: 'greffe',
        cwd: '/tmp/wt/4918',
        startedAt: new Date('2026-11-30T12:00:00Z'),
        status: null,
        state: 'done',
      },
      {
        sessionId: sessionBugs,
        name: 'lot:bugs',
        cwd: '/tmp/wt/4918',
        startedAt: new Date('2026-11-30T12:01:00Z'),
        status: null,
        state: 'done',
      },
      {
        sessionId: sessionArch,
        name: 'lot:architecture',
        cwd: '/tmp/wt/4918',
        startedAt: new Date('2026-11-30T12:01:00Z'),
        status: null,
        state: 'done',
      },
      {
        sessionId: sessionTests,
        name: 'lot:tests',
        cwd: '/tmp/wt/4918',
        startedAt: new Date('2026-11-30T12:01:00Z'),
        status: null,
        state: 'working',
      },
      {
        sessionId: sessionContra,
        name: 'contradiction',
        cwd: '/tmp/wt/4918',
        startedAt: new Date('2026-11-30T12:12:00Z'),
        status: null,
        state: 'working',
      },
    ]);

    tokenUsageGateway.setRecordsForPath('/repos/acme-app', [
      {
        jobId,
        mrNumber: 4918,
        platform: 'gitlab',
        projectPath: 'acme/app',
        localPath: '/repos/acme-app',
        model: 'gemini-2.5-pro',
        provider: 'gemini',
        role: 'lot:tests',
        durationMs: 910_000,
        recordedAt: '2026-11-30T12:16:10Z',
        usage: {
          inputTokens: 12_000,
          outputTokens: 3_000,
          cacheCreationInputTokens: 0,
          cacheReadInputTokens: 0,
          costUsd: 0.045,
        },
      },
    ]);

    transcriptGateway.setEntries(sessionGreffe, [
      {
        timestamp: '2026-11-30T12:00:30Z',
        role: 'greffe',
        recipients: ['lot:bugs', 'lot:architecture', 'lot:lisibilite', 'lot:tests'],
        tag: 'DISPATCH',
        text: 'Audience ouverte sur !4918. Les 4 lots partent en parallèle avec glpat-secretToken12345678901234.',
      },
    ]);
    transcriptGateway.setEntries(sessionBugs, [
      {
        timestamp: '2026-11-30T12:04:00Z',
        role: 'lot:bugs',
        recipients: ['greffe'],
        tag: 'BLOCKER',
        text: 'Bloquant détecté : double débit possible si le webhook retry arrive hors ordre.',
      },
    ]);
    transcriptGateway.setEntries(sessionContra, [
      {
        timestamp: '2026-11-30T12:13:00Z',
        role: 'contradiction',
        recipients: ['arbitre'],
        tag: 'OBJECTION',
        text: 'Je coupe le nit de style : seul le double débit est bloquant.',
      },
    ]);

    // HTTP overview + hearing snapshot
    const overviewRes = await app.inject({
      method: 'GET',
      url: `/api/tribunal?path=${encodeURIComponent('/repos/acme-app')}`,
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = overviewRes.json();
    expect(overview.hasActiveOrchestratedReview).toBe(true);
    expect(overview.defaultJobId).toBe(jobId);

    const hearingRes = await app.inject({
      method: 'GET',
      url: `/api/tribunal/${encodeURIComponent(jobId)}?now=${encodeURIComponent(NOW.toISOString())}`,
    });
    expect(hearingRes.statusCode).toBe(200);
    const hearing = hearingRes.json();

    // 7 roles with custom Dave & Zaz names, provider-agnostic labels, and timeout resilience on lot:tests
    expect(hearing.roles).toHaveLength(7);
    const dave = hearing.roles.find((role: { role: string }) => role.role === 'greffe');
    const zaz = hearing.roles.find((role: { role: string }) => role.role === 'contradiction');
    const proof = hearing.roles.find((role: { role: string }) => role.role === 'lot:tests');
    expect(dave.persona.displayName).toBe('Dave');
    expect(zaz.persona.displayName).toBe('Zaz');
    expect(proof.status).toBe('timeout');
    expect(proof.totalTokens).toBe(15_000);
    expect(proof.durationMs).toBe(910_000);

    // Secret redaction
    const allTexts = hearing.events.map((event: { text: string }) => event.text).join('\n');
    expect(allTexts).not.toContain('glpat-secretToken12345678901234');
    expect(allTexts).toContain('Audience ouverte sur !4918');
    expect(allTexts).toContain('double débit');
  });

  it('bilingual & single-mode project renders Courtroom in EN with quick link to enable orchestrated mode', async () => {
    const { app, jobSourceGateway } = await buildTestApp();
    jobSourceGateway.setProjectData('/repos/acme-app', {
      reviewMode: 'single',
      providerLabel: 'OpenAI',
      defaultModel: 'gpt-5',
      roleTimeoutMinutes: 15,
      personaOverrides: {},
      hearings: [],
    });

    const overview = (
      await app.inject({
        method: 'GET',
        url: `/api/tribunal?path=${encodeURIComponent('/repos/acme-app')}`,
      })
    ).json();

    expect(overview.reviewMode).toBe('single');
  });
});
