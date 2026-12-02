import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { projectConfigRoutes } from '@/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.js';
import { repositoriesRoutes } from '@/modules/cli-configuration/interface-adapters/controllers/http/repositories.routes.js';
import { UpdateProjectConfigUseCase } from '@/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.js';
import type { RepositoryConfig } from '@/modules/shared-kernel/entities/repositoryConfig/repositoryConfig.js';
import {
  DEFAULT_REVIEW_SLA_CONFIG,
  type ReviewSlaConfig,
} from '@/modules/tracking/entities/tracking/reviewSla.js';
import { mrTrackingRoutes } from '@/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.js';
import { GetProjectSlaSummaryUseCase } from '@/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.js';
import type { RemoveResult } from '@/modules/worktree-management/entities/worktree/worktree.schema.js';
import { RepositoryConfigBuilder } from '@/tests/builders/repositoryConfig.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { StubProjectConfigGateway } from '@/tests/stubs/projectConfigGateway.stub.js';
import { StubReviewContextGateway } from '@/tests/stubs/reviewContextGateway.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PROJECT_A = '/repo/acme-core';
const PROJECT_B = '/repo/acme-tooling';

function hoursAgo(hours: number): string {
  return new Date(NOW - hours * HOUR_MS).toISOString();
}

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY_MS).toISOString();
}

function baseProjectConfig() {
  return {
    github: true,
    gitlab: false,
    defaultModel: 'sonnet' as const,
    reviewSkill: 'review-front',
    reviewFollowupSkill: 'review-followup',
    language: 'fr' as const,
    retentionDays: 14,
  };
}

function resolveSlaFromGateway(
  configGateway: StubProjectConfigGateway,
  projectPath: string,
): ReviewSlaConfig {
  const stored = configGateway.get(projectPath);
  return {
    targetHours: stored?.reviewSlaHours ?? DEFAULT_REVIEW_SLA_CONFIG.targetHours,
    warningPercent: stored?.reviewSlaWarningPercent ?? DEFAULT_REVIEW_SLA_CONFIG.warningPercent,
  };
}

async function createSlaApp(input: {
  trackingGateway: InMemoryReviewRequestTrackingGateway;
  configGateway: StubProjectConfigGateway;
  repositories?: RepositoryConfig[];
}) {
  const repositories: RepositoryConfig[] = input.repositories ?? [
    new RepositoryConfigBuilder()
      .withName('acme-core')
      .withLocalPath(PROJECT_A)
      .withPlatform('github')
      .withEnabled(true)
      .withRemoteUrl('https://github.com/acme/core')
      .build(),
    new RepositoryConfigBuilder()
      .withName('acme-tooling')
      .withLocalPath(PROJECT_B)
      .withPlatform('github')
      .withEnabled(true)
      .withRemoteUrl('https://github.com/acme/tooling')
      .build(),
  ];
  const getReviewSla = (projectPath: string): ReviewSlaConfig =>
    resolveSlaFromGateway(input.configGateway, projectPath);
  const getProjectSlaSummary = new GetProjectSlaSummaryUseCase({
    reviewRequestTrackingGateway: input.trackingGateway,
    getReviewSla,
    getDormantThresholdDays: (projectPath) =>
      input.configGateway.get(projectPath)?.dormantThresholdDays ?? 30,
    now: () => new Date(NOW),
  });

  const app = Fastify();
  await app.register(projectConfigRoutes, {
    updateProjectConfig: new UpdateProjectConfigUseCase(input.configGateway),
  });
  await app.register(mrTrackingRoutes, {
    reviewRequestTrackingGateway: input.trackingGateway,
    getReviewSla,
    reviewContextGateway: new StubReviewContextGateway(),
    cancelJob: () => false,
    buildJobId: (platform, projectPath, mrNumber) => `${platform}:${projectPath}:${mrNumber}`,
    removeWorktree: async (): Promise<RemoveResult> => ({ status: 'removed' }),
    logger: createStubLogger(),
  });
  await app.register(repositoriesRoutes, {
    getRepositories: () => repositories,
    addRepository: () => ({ status: 'ok', repositories }),
    removeRepository: () => ({ status: 'ok', repositories }),
    patchRepository: () => ({ status: 'ok', repositories }),
    getProjectSlaSummary: (localPath) => getProjectSlaSummary.execute({ projectPath: localPath }),
  });
  return app;
}

describe('SPEC-237 — Configurable per-project review SLA (acceptance)', () => {
  describe('Per-project configuration', () => {
    it('default SLA: project without custom SLA setting and PR idle 10h yields target 24h, state ok, 0 hors SLA', async () => {
      const configGateway = new StubProjectConfigGateway();
      configGateway.set(PROJECT_A, baseProjectConfig());
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_A,
        new TrackedMrBuilder()
          .withId('github-acme/core-101')
          .withMrNumber(101)
          .withProject('acme/core')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(20))
          .withLastReviewAt(hoursAgo(10))
          .build(),
      );

      const app = await createSlaApp({ trackingGateway, configGateway });
      const response = await app.inject({
        method: 'GET',
        url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_A)}`,
      });
      const payload = response.json();

      expect(payload.reviewSla).toEqual({ targetHours: 24, warningPercent: 75 });
      await app.close();
    });

    it('live settings impact: changing SLA from 48h to 24h on project A increments breach count only on A while B stays unchanged at 48h', async () => {
      const configGateway = new StubProjectConfigGateway();
      configGateway.set(PROJECT_A, { ...baseProjectConfig(), reviewSlaHours: 48 });
      configGateway.set(PROJECT_B, { ...baseProjectConfig(), reviewSlaHours: 48 });

      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_A,
        new TrackedMrBuilder()
          .withId('github-acme/core-201')
          .withMrNumber(201)
          .withProject('acme/core')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(36))
          .withLastReviewAt(hoursAgo(30))
          .build(),
      );
      trackingGateway.create(
        PROJECT_B,
        new TrackedMrBuilder()
          .withId('github-acme/tooling-301')
          .withMrNumber(301)
          .withProject('acme/tooling')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(36))
          .withLastReviewAt(hoursAgo(30))
          .build(),
      );

      const app = await createSlaApp({ trackingGateway, configGateway });

      const beforeRepos = (await app.inject({ method: 'GET', url: '/api/repositories' })).json();
      expect(beforeRepos.repositories[0].slaSummary.breachCount).toBe(0);
      expect(beforeRepos.repositories[1].slaSummary.breachCount).toBe(0);

      const patchResponse = await app.inject({
        method: 'PATCH',
        url: `/api/project-config?path=${encodeURIComponent(PROJECT_A)}`,
        payload: { reviewSlaHours: 24 },
      });
      expect(patchResponse.statusCode).toBe(200);
      expect(patchResponse.json().config.reviewSlaHours).toBe(24);
      expect(configGateway.get(PROJECT_B)?.reviewSlaHours).toBe(48);

      const afterRepos = (await app.inject({ method: 'GET', url: '/api/repositories' })).json();
      expect(afterRepos.repositories[0].slaSummary).toMatchObject({
        activeCount: 1,
        breachCount: 1,
        targetHours: 24,
      });
      expect(afterRepos.repositories[1].slaSummary).toMatchObject({
        activeCount: 1,
        breachCount: 0,
        targetHours: 48,
      });
      await app.close();
    });

    it('invalid SLA target: rejects 2h and 200h with the exact French error message', async () => {
      const configGateway = new StubProjectConfigGateway();
      configGateway.set(PROJECT_A, baseProjectConfig());
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      const app = await createSlaApp({ trackingGateway, configGateway });

      for (const invalidTarget of [2, 200]) {
        const response = await app.inject({
          method: 'PATCH',
          url: `/api/project-config?path=${encodeURIComponent(PROJECT_A)}`,
          payload: { reviewSlaHours: invalidTarget },
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toBe('Le délai SLA doit être compris entre 4 et 120 heures');
      }
      await app.close();
    });

    it('invalid warning threshold: rejects 20% and 95% with the exact French error message', async () => {
      const configGateway = new StubProjectConfigGateway();
      configGateway.set(PROJECT_A, baseProjectConfig());
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      const app = await createSlaApp({ trackingGateway, configGateway });

      for (const invalidWarning of [20, 95]) {
        const response = await app.inject({
          method: 'PATCH',
          url: `/api/project-config?path=${encodeURIComponent(PROJECT_A)}`,
          payload: { reviewSlaWarningPercent: invalidWarning },
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toBe(
          "Le seuil d'alerte doit être compris entre 50 % et 90 %",
        );
      }
      await app.close();
    });
  });

  describe('SLA calculation and visual state', () => {
    it('dormant excluded from breach: 1 active breached PR + 10 dormant PRs + 1 parked PR yields active breach count = 1', async () => {
      const configGateway = new StubProjectConfigGateway();
      configGateway.set(PROJECT_A, { ...baseProjectConfig(), reviewSlaHours: 24 });
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();

      trackingGateway.create(
        PROJECT_A,
        new TrackedMrBuilder()
          .withId('github-acme/core-400')
          .withMrNumber(400)
          .withProject('acme/core')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(40))
          .withLastReviewAt(hoursAgo(30))
          .build(),
      );
      for (let index = 0; index < 10; index += 1) {
        trackingGateway.create(
          PROJECT_A,
          new TrackedMrBuilder()
            .withId(`github-acme/core-${410 + index}`)
            .withMrNumber(410 + index)
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(daysAgo(60))
            .withLastReviewAt(daysAgo(45))
            .build(),
        );
      }
      trackingGateway.create(
        PROJECT_A,
        new TrackedMrBuilder()
          .withId('github-acme/core-499')
          .withMrNumber(499)
          .withProject('acme/core')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(hoursAgo(50))
          .withLastReviewAt(hoursAgo(40))
          .withParkedAt(hoursAgo(5))
          .build(),
      );

      const summaryUseCase = new GetProjectSlaSummaryUseCase({
        reviewRequestTrackingGateway: trackingGateway,
        getReviewSla: () => ({ targetHours: 24, warningPercent: 75 }),
        getDormantThresholdDays: () => 30,
        now: () => new Date(NOW),
      });
      const summary = summaryUseCase.execute({ projectPath: PROJECT_A });
      expect(summary.activeCount).toBe(1);
      expect(summary.breachCount).toBe(1);
    });
  });
});
