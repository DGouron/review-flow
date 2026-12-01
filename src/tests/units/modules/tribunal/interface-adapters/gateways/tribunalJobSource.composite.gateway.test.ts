import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { RoleSessionJobFileSystemGateway } from '@/modules/claude-invocation/interface-adapters/gateways/roleSessionJob.fileSystem.gateway.js';
import { TribunalJobSourceCompositeGateway } from '@/modules/tribunal/interface-adapters/gateways/tribunalJobSource.composite.gateway.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';
import { StubTokenUsageGateway } from '@/tests/stubs/tokenUsage.stub.js';

describe('TribunalJobSourceCompositeGateway', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('aggregates project config persona overrides, queue jobs, and token records', async () => {
    const projectDir = mkdtempSync(join(tmpdir(), 'tribunal-proj-'));
    const jobsDir = mkdtempSync(join(tmpdir(), 'tribunal-jobs-'));
    tempDirs.push(projectDir, jobsDir);

    mkdirSync(join(projectDir, '.claude', 'reviews'), { recursive: true });
    writeFileSync(
      join(projectDir, '.claude', 'reviews', 'config.json'),
      JSON.stringify({
        github: true,
        gitlab: false,
        defaultModel: 'sonnet',
        provider: 'gemini',
        model: 'gemini-2.5-pro',
        reviewSkill: 'review-back',
        reviewFollowupSkill: 'review-followup',
        review: { mode: 'orchestrated', roleTimeoutMinutes: 20 },
        tribunal: { personas: { greffe: { displayName: 'Dave' } } },
      }),
      'utf-8',
    );

    const gateway = new TribunalJobSourceCompositeGateway({
      getJobsStatus: () => ({
        active: [
          {
            id: 'github:acme/app:99',
            platform: 'github',
            projectPath: 'acme/app',
            localPath: projectDir,
            mrNumber: 99,
            title: 'feat(tribunal): live 3d',
            status: 'running',
            startedAt: '2026-11-30T12:00:00Z',
          },
        ],
        recent: [],
      }),
      roleSessionJobGateway: new RoleSessionJobFileSystemGateway(jobsDir),
      tokenUsageGateway: new StubTokenUsageGateway(),
      trackingGateway: new InMemoryReviewRequestTrackingGateway(),
      getRepositories: () => [{ localPath: projectDir, enabled: true }],
    });

    const sources = await gateway.listProjectHearings(projectDir);
    expect(sources.reviewMode).toBe('orchestrated');
    expect(sources.providerLabel).toBe('Google Gemini');
    expect(sources.personaOverrides.greffe?.displayName).toBe('Dave');
    expect(sources.hearings).toHaveLength(1);

    const detail = await gateway.findHearingByJobId('github:acme/app:99');
    expect(detail?.hearing.mrNumber).toBe(99);
  });
});
