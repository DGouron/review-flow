import { describe, expect, it } from 'vitest';

import { parseSessionId } from '@/modules/claude-invocation/entities/claudeSession/claudeSession.schema.js';
import { deriveTribunalHearingSnapshot } from '@/modules/tribunal/entities/hearing/hearingDerivation.js';
import { resolveRolePersonaRoster } from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';

describe('deriveTribunalHearingSnapshot', () => {
  it('marks timed-out role as timeout while preserving token count and duration', () => {
    const sessionId = parseSessionId('abcd1234');
    const snapshot = deriveTribunalHearingSnapshot({
      jobId: 'gitlab:acme/app:42',
      mrNumber: 42,
      platform: 'gitlab',
      projectPath: 'acme/app',
      title: 'feat(core): test timeout',
      url: 'https://gitlab.com/acme/app/-/merge_requests/42',
      sourceBranch: 'feat/test',
      targetBranch: 'main',
      isLive: true,
      providerLabel: 'Anthropic',
      defaultModel: 'sonnet-4',
      startedAt: '2026-11-30T12:00:00Z',
      completedAt: null,
      timeoutMs: 15 * 60_000,
      now: new Date('2026-11-30T12:20:00Z'),
      personas: resolveRolePersonaRoster(),
      roleSessions: [
        { sessionId, role: 'lot:tests', launchedAt: '2026-11-30T12:00:00Z', audits: [] },
      ],
      backgroundSessions: [
        {
          sessionId,
          name: 'lot:tests',
          cwd: '/tmp/wt',
          startedAt: null,
          status: null,
          state: 'working',
        },
      ],
      tokenRecords: [
        {
          jobId: 'gitlab:acme/app:42',
          mrNumber: 42,
          platform: 'gitlab',
          projectPath: 'acme/app',
          localPath: '/repos/acme',
          model: 'sonnet-4',
          role: 'lot:tests',
          durationMs: 920_000,
          recordedAt: '2026-11-30T12:15:20Z',
          usage: {
            inputTokens: 10_000,
            outputTokens: 2_000,
            cacheCreationInputTokens: 0,
            cacheReadInputTokens: 0,
            costUsd: 0.05,
          },
        },
      ],
      transcriptEntries: [],
    });

    const testsRole = snapshot.roles.find((entry) => entry.role === 'lot:tests');
    expect(testsRole?.status).toBe('timeout');
    expect(testsRole?.totalTokens).toBe(12_000);
    expect(testsRole?.durationMs).toBe(920_000);
  });

  it('marks done a lot idle after its answer although the supervisor still reads it working', () => {
    const sessionId = parseSessionId('abcd1234');
    const snapshot = deriveTribunalHearingSnapshot({
      jobId: 'gitlab:acme/app:42',
      mrNumber: 42,
      platform: 'gitlab',
      projectPath: 'acme/app',
      title: 'feat(core): lot answered',
      url: 'https://gitlab.com/acme/app/-/merge_requests/42',
      sourceBranch: 'feat/test',
      targetBranch: 'main',
      isLive: true,
      providerLabel: 'Anthropic',
      defaultModel: 'sonnet-4',
      startedAt: '2026-11-30T12:00:00Z',
      completedAt: null,
      timeoutMs: 15 * 60_000,
      now: new Date('2026-11-30T12:04:00Z'),
      personas: resolveRolePersonaRoster(),
      roleSessions: [
        { sessionId, role: 'lot:bugs', launchedAt: '2026-11-30T12:00:00Z', audits: [] },
      ],
      backgroundSessions: [
        {
          sessionId,
          name: 'lot:bugs',
          cwd: '/tmp/wt',
          startedAt: null,
          status: 'idle',
          state: 'working',
        },
      ],
      tokenRecords: [],
      transcriptEntries: [],
    });

    const bugsRole = snapshot.roles.find((entry) => entry.role === 'lot:bugs');
    expect(bugsRole?.status).toBe('done');
  });
});
