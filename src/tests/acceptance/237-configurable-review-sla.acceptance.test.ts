import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import { buildPrDetailModel, renderPrDetailHtml } from '@/dashboard/modules/prDetailPanel.js';
import { buildReviewQueueModel } from '@/dashboard/modules/reviewQueue.js';
import { renderReviewQueueHtml } from '@/dashboard/modules/reviewQueueView.js';
import {
  validateReviewSlaHours,
  validateReviewSlaWarningPercent,
} from '@/dashboard/modules/settingsModal.js';
import { buildTabBarModel, renderTabBarHtml } from '@/dashboard/modules/tabBar.js';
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
  afterEach(() => setLanguage('en'));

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

      const queueModel = buildReviewQueueModel({
        pendingFix: payload.pendingFix,
        pendingApproval: payload.pendingApproval,
        parked: payload.parked,
        activeJobs: [],
        projectAliases: ['acme/core'],
        nowMs: NOW,
        activeLane: 'approve',
        authorFilter: null,
        reviewSla: payload.reviewSla,
      });

      expect(queueModel.rows).toHaveLength(1);
      expect(queueModel.rows[0]?.sla?.targetHours).toBe(24);
      expect(queueModel.rows[0]?.sla?.state).toBe('ok');
      expect(queueModel.slaBreachCount).toBe(0);
      await app.close();
    });

    it('live settings impact: changing SLA from 48h to 24h on project A increments breach count only on A while B stays unchanged at 48h', async () => {
      setLanguage('fr');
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

      const tabBarModel = buildTabBarModel({
        repositories: afterRepos.repositories,
        activeTabId: PROJECT_A,
      });
      const tabBarHtml = renderTabBarHtml(tabBarModel);
      expect(tabBarHtml).toContain('acme-core');
      expect(tabBarHtml).toContain('1');
      expect(tabBarHtml).toContain('acme-tooling');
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
        expect(validateReviewSlaHours(String(invalidTarget))).toEqual({
          ok: false,
          message: 'Le délai SLA doit être compris entre 4 et 120 heures',
        });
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
        expect(validateReviewSlaWarningPercent(String(invalidWarning))).toEqual({
          ok: false,
          message: "Le seuil d'alerte doit être compris entre 50 % et 90 %",
        });
      }
      await app.close();
    });
  });

  describe('SLA calculation and visual state', () => {
    it('warning threshold: SLA 24h, warning 75%, PR idle 20h yields state warn (83%) and is not counted as breach', () => {
      const pendingApproval: Array<Record<string, unknown>> = [
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-102')
            .withMrNumber(102)
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(24))
            .withLastReviewAt(hoursAgo(20))
            .build(),
        },
      ];

      const queueModel = buildReviewQueueModel({
        pendingFix: [],
        pendingApproval,
        parked: [],
        activeJobs: [],
        projectAliases: ['acme/core'],
        nowMs: NOW,
        activeLane: 'approve',
        authorFilter: null,
        reviewSla: { targetHours: 24, warningPercent: 75 },
      });

      expect(queueModel.rows[0]?.sla?.state).toBe('warn');
      expect(queueModel.rows[0]?.sla?.percent).toBe(83);
      expect(queueModel.slaBreachCount).toBe(0);
    });

    it('breach with overrun: SLA 24h, PR idle 30h in approve lane yields state breach, displays +6h, breach count = 1', () => {
      setLanguage('fr');
      const mr = new TrackedMrBuilder()
        .withId('github-acme/core-103')
        .withMrNumber(103)
        .withProject('acme/core')
        .withPlatform('github')
        .withState('pending-approval')
        .withCreatedAt(hoursAgo(40))
        .withLastReviewAt(hoursAgo(30))
        .build();

      const queueModel = buildReviewQueueModel({
        pendingFix: [],
        pendingApproval: [{ ...mr }],
        parked: [],
        activeJobs: [],
        projectAliases: ['acme/core'],
        nowMs: NOW,
        activeLane: 'approve',
        authorFilter: null,
        reviewSla: { targetHours: 24, warningPercent: 75 },
      });

      expect(queueModel.rows[0]?.sla?.state).toBe('breach');
      expect(queueModel.rows[0]?.sla?.overrunHours).toBe(6);
      expect(queueModel.slaBreachCount).toBe(1);

      const queueHtml = renderReviewQueueHtml(queueModel, t);
      expect(queueHtml).toContain('+6h');
      expect(queueHtml).toContain('Hors SLA');

      const detailModel = buildPrDetailModel(queueModel.rows[0], mr);
      const detailHtml = renderPrDetailHtml(detailModel, t);
      expect(detailHtml).toContain('+6h');
      expect(detailHtml).toContain('24h');
    });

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

      const app = await createSlaApp({ trackingGateway, configGateway });
      const trackingPayload = (
        await app.inject({
          method: 'GET',
          url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_A)}`,
        })
      ).json();

      const queueModel = buildReviewQueueModel({
        pendingFix: trackingPayload.pendingFix,
        pendingApproval: trackingPayload.pendingApproval,
        parked: trackingPayload.parked,
        activeJobs: [],
        projectAliases: ['acme/core'],
        nowMs: NOW,
        activeLane: 'approve',
        authorFilter: null,
        dormantThresholdDays: trackingPayload.dormantThresholdDays,
        reviewSla: trackingPayload.reviewSla,
      });

      expect(queueModel.slaBreachCount).toBe(1);
      expect(queueModel.totalSlaBreachCount).toBe(1);
      const dormantRows = queueModel.allRows.filter((row) => row.lane === 'dormant');
      const parkedRows = queueModel.allRows.filter((row) => row.lane === 'parked');
      expect(dormantRows).toHaveLength(10);
      expect(dormantRows.every((row) => row.sla === null)).toBe(true);
      expect(parkedRows).toHaveLength(1);
      expect(parkedRows.every((row) => row.sla === null)).toBe(true);
      await app.close();
    });
  });

  describe('Filtering, sorting, and project overview', () => {
    it('hors-SLA filter toggle: with 2 ok PRs and 1 breached PR, toggling Hors SLA shows only the 1 breached PR', () => {
      setLanguage('fr');
      const pendingApproval: Array<Record<string, unknown>> = [
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-501')
            .withMrNumber(501)
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(8))
            .withLastReviewAt(hoursAgo(5))
            .build(),
        },
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-502')
            .withMrNumber(502)
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(12))
            .withLastReviewAt(hoursAgo(10))
            .build(),
        },
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-503')
            .withMrNumber(503)
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(40))
            .withLastReviewAt(hoursAgo(30))
            .build(),
        },
      ];

      const queueModel = buildReviewQueueModel({
        pendingFix: [],
        pendingApproval,
        parked: [],
        activeJobs: [],
        projectAliases: ['acme/core'],
        nowMs: NOW,
        activeLane: 'approve',
        authorFilter: null,
        reviewSla: { targetHours: 24, warningPercent: 75 },
        slaBreachOnly: true,
      });

      expect(queueModel.slaBreachCount).toBe(1);
      expect(queueModel.rows.map((row) => row.mrNumber)).toEqual([503]);

      const html = renderReviewQueueHtml(queueModel, t);
      expect(html).toContain('data-action="toggle-sla-breach"');
      expect(html).toContain('aria-pressed="true"');
      expect(html).toContain('Hors SLA');
    });

    it('urgency sort: PR A idle 40h, PR B idle 12h, PR C idle 28h with SLA 24h orders PR A, PR C, PR B by default', () => {
      setLanguage('fr');
      const pendingApproval: Array<Record<string, unknown>> = [
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-602')
            .withMrNumber(602)
            .withTitle('feat: PR B')
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(15))
            .withLastReviewAt(hoursAgo(12))
            .build(),
        },
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-603')
            .withMrNumber(603)
            .withTitle('feat: PR C')
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(30))
            .withLastReviewAt(hoursAgo(28))
            .build(),
        },
        {
          ...new TrackedMrBuilder()
            .withId('github-acme/core-601')
            .withMrNumber(601)
            .withTitle('feat: PR A')
            .withProject('acme/core')
            .withPlatform('github')
            .withState('pending-approval')
            .withCreatedAt(hoursAgo(45))
            .withLastReviewAt(hoursAgo(40))
            .build(),
        },
      ];

      const queueModel = buildReviewQueueModel({
        pendingFix: [],
        pendingApproval,
        parked: [],
        activeJobs: [],
        projectAliases: ['acme/core'],
        nowMs: NOW,
        activeLane: 'approve',
        authorFilter: null,
        reviewSla: { targetHours: 24, warningPercent: 75 },
      });

      expect(queueModel.sortBy).toBe('sla-urgency');
      expect(queueModel.rows.map((row) => row.mrNumber)).toEqual([601, 603, 602]);

      const html = renderReviewQueueHtml(queueModel, t);
      expect(html).toContain('data-action="queue-sort"');
      expect(html).toContain('SLA (urgence)');
    });
  });
});
