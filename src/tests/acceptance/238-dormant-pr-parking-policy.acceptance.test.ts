import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { parseProjectConfig } from '@/config/projectConfig.js';
import {
  buildDormantCloseModalModel,
  renderDormantCloseModalHtml,
} from '@/dashboard/modules/dormantCloseModal.js';
import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import { buildReviewQueueModel } from '@/dashboard/modules/reviewQueue.js';
import { renderReviewQueueHtml } from '@/dashboard/modules/reviewQueueView.js';
import { buildTeamViewModel, renderTeamViewHtml } from '@/dashboard/modules/teamView.js';
import { UpdateProjectConfigUseCase } from '@/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.js';
import { DORMANT_CONCENTRATION_THRESHOLD } from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import { dormantPolicyRoutes } from '@/modules/tracking/interface-adapters/controllers/http/dormantPolicy.routes.js';
import { mrTrackingRoutes } from '@/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.js';
import { CloseDormantMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.js';
import { ParkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/parkMergeRequests.usecase.js';
import { RecordPushUseCase } from '@/modules/tracking/usecases/tracking/recordPush.usecase.js';
import { RecordReviewCompletionUseCase } from '@/modules/tracking/usecases/tracking/recordReviewCompletion.usecase.js';
import { TrackAssignmentUseCase } from '@/modules/tracking/usecases/tracking/trackAssignment.usecase.js';
import { UnparkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.js';
import type { RemoveResult } from '@/modules/worktree-management/entities/worktree/worktree.schema.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { StubNoteCommentPostGateway } from '@/tests/stubs/noteCommentPost.stub.js';
import { StubProjectConfigGateway } from '@/tests/stubs/projectConfigGateway.stub.js';
import { StubReviewContextGateway } from '@/tests/stubs/reviewContextGateway.stub.js';
import { StubReviewRequestCloseGateway } from '@/tests/stubs/reviewRequestClose.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const PROJECT_PATH = '/repo/acme-app';

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY).toISOString();
}

async function createTrackingApp(
  trackingGateway: InMemoryReviewRequestTrackingGateway,
  dormantThresholdDays: 14 | 30 | 45 | 60 = 30,
  options: {
    noteCommentPostGateway?: StubNoteCommentPostGateway;
    reviewRequestCloseGateway?: StubReviewRequestCloseGateway;
  } = {},
) {
  const noteCommentPostGateway = options.noteCommentPostGateway ?? new StubNoteCommentPostGateway();
  const reviewRequestCloseGateway =
    options.reviewRequestCloseGateway ?? new StubReviewRequestCloseGateway();
  const app = Fastify();
  await app.register(mrTrackingRoutes, {
    reviewRequestTrackingGateway: trackingGateway,
    getDormantThresholdDays: () => dormantThresholdDays,
    reviewContextGateway: new StubReviewContextGateway(),
    cancelJob: () => false,
    buildJobId: (platform, projectPath, mrNumber) => `${platform}:${projectPath}:${mrNumber}`,
    removeWorktree: async (): Promise<RemoveResult> => ({ status: 'removed' }),
    logger: createStubLogger(),
  });
  await app.register(dormantPolicyRoutes, {
    parkMergeRequests: new ParkMergeRequestsUseCase(trackingGateway),
    unparkMergeRequests: new UnparkMergeRequestsUseCase(trackingGateway),
    closeDormantMergeRequests: new CloseDormantMergeRequestsUseCase(
      trackingGateway,
      () => noteCommentPostGateway,
      () => reviewRequestCloseGateway,
    ),
    logger: createStubLogger(),
  });
  return app;
}

describe('SPEC-238 — Dormant PR parking policy (acceptance)', () => {
  afterEach(() => setLanguage('en'));

  describe('Dormant threshold and detection', () => {
    it('configurable dormant threshold: PR idle 18 days moves to Dormantes when project threshold is 14 days', async () => {
      const configGateway = new StubProjectConfigGateway();
      configGateway.set(PROJECT_PATH, {
        github: true,
        gitlab: false,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
      });

      const updateUseCase = new UpdateProjectConfigUseCase(configGateway);
      const updateResult = updateUseCase.execute({
        path: PROJECT_PATH,
        patch: { dormantThresholdDays: 14 },
      });
      expect(updateResult.status).toBe('success');

      const parsedConfig = parseProjectConfig({
        github: true,
        gitlab: false,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        dormantThresholdDays: 14,
      });
      expect(parsedConfig.dormantThresholdDays).toBe(14);

      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-101')
          .withMrNumber(101)
          .withProject('acme/app')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(25))
          .withLastReviewAt(daysAgo(18))
          .build(),
      );

      const app = await createTrackingApp(trackingGateway, 14);
      const response = await app.inject({
        method: 'GET',
        url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_PATH)}`,
      });
      const payload = response.json();
      expect(payload.dormantThresholdDays).toBe(14);

      const queueModel = buildReviewQueueModel({
        pendingFix: payload.pendingFix,
        pendingApproval: payload.pendingApproval,
        parked: payload.parked,
        activeJobs: [],
        projectAliases: ['acme/app'],
        nowMs: NOW,
        activeLane: 'dormant',
        authorFilter: null,
        dormantThresholdDays: payload.dormantThresholdDays,
      });

      expect(queueModel.lanes.find((lane) => lane.key === 'approve')?.count).toBe(0);
      expect(queueModel.lanes.find((lane) => lane.key === 'dormant')?.count).toBe(1);
      expect(queueModel.rows.map((row) => row.mrNumber)).toEqual([101]);
    });

    it('concentration banner: shown in Dormantes when @thomas has 12 dormant PRs', () => {
      setLanguage('fr');
      const dormantMrs: Array<Record<string, unknown>> = Array.from({ length: 12 }, (_, index) => ({
        ...new TrackedMrBuilder()
          .withId(`github-acme/app-${4800 + index}`)
          .withMrNumber(4800 + index)
          .withProject('acme/app')
          .withPlatform('github')
          .withAuthor({ username: 'thomas', displayName: null })
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      }));

      const model = buildReviewQueueModel({
        pendingFix: [],
        pendingApproval: dormantMrs,
        parked: [],
        activeJobs: [],
        projectAliases: ['acme/app'],
        nowMs: NOW,
        activeLane: 'dormant',
        authorFilter: null,
        dormantThresholdDays: 30,
      });

      expect(DORMANT_CONCENTRATION_THRESHOLD).toBe(5);
      expect(model.dormantConcentrations).toHaveLength(1);
      expect(model.dormantConcentrations[0]).toMatchObject({
        author: 'thomas',
        count: 12,
      });

      const html = renderReviewQueueHtml(model, t);
      expect(html).toContain('thomas');
      expect(html).toContain('12');
      expect(html).toContain('data-action="park-author"');
      expect(html).toContain('data-author="thomas"');
      expect(html).toContain('Parquer');
      expect(html).toContain('Fermer sur GitHub');
    });

    it('no banner below threshold: no concentration banner shown when @alice has 3 dormant PRs', () => {
      setLanguage('fr');
      const dormantMrs: Array<Record<string, unknown>> = Array.from({ length: 3 }, (_, index) => ({
        ...new TrackedMrBuilder()
          .withId(`github-acme/app-${4900 + index}`)
          .withMrNumber(4900 + index)
          .withProject('acme/app')
          .withPlatform('github')
          .withAuthor({ username: 'alice', displayName: null })
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      }));

      const model = buildReviewQueueModel({
        pendingFix: [],
        pendingApproval: dormantMrs,
        parked: [],
        activeJobs: [],
        projectAliases: ['acme/app'],
        nowMs: NOW,
        activeLane: 'dormant',
        authorFilter: null,
        dormantThresholdDays: 30,
      });

      expect(model.dormantConcentrations).toEqual([]);
      const html = renderReviewQueueHtml(model, t);
      expect(html).not.toContain('data-action="park-author"');
    });
  });

  describe('Local parking (non-destructive)', () => {
    it('park single PR: moves PR #4801 to Parquées and excludes it from Dormantes without platform calls', async () => {
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-4801')
          .withMrNumber(4801)
          .withProject('acme/app')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );

      const app = await createTrackingApp(trackingGateway);
      const parkResponse = await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/park',
        payload: { projectPath: PROJECT_PATH, mrIds: ['github-acme/app-4801'] },
      });

      expect(parkResponse.statusCode).toBe(200);
      expect(parkResponse.json()).toEqual({
        success: true,
        parked: ['github-acme/app-4801'],
        notFound: [],
      });

      const listResponse = await app.inject({
        method: 'GET',
        url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_PATH)}`,
      });
      const payload = listResponse.json();
      expect(payload.pendingApproval).toHaveLength(0);
      expect(payload.parked).toHaveLength(1);
      expect(payload.parked[0].mrNumber).toBe(4801);

      const queueModel = buildReviewQueueModel({
        pendingFix: payload.pendingFix,
        pendingApproval: payload.pendingApproval,
        parked: payload.parked,
        activeJobs: [],
        projectAliases: ['acme/app'],
        nowMs: NOW,
        activeLane: 'parked',
        authorFilter: null,
        dormantThresholdDays: payload.dormantThresholdDays,
      });

      expect(queueModel.lanes.find((lane) => lane.key === 'dormant')?.count).toBe(0);
      expect(queueModel.lanes.find((lane) => lane.key === 'parked')?.count).toBe(1);
      expect(queueModel.rows.map((row) => row.mrNumber)).toEqual([4801]);
    });

    it('undo park: unparking restores PR #4801 back to Dormantes', async () => {
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-4801')
          .withMrNumber(4801)
          .withProject('acme/app')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );

      const app = await createTrackingApp(trackingGateway);
      await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/park',
        payload: { projectPath: PROJECT_PATH, mrIds: ['github-acme/app-4801'] },
      });

      const unparkResponse = await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/unpark',
        payload: { projectPath: PROJECT_PATH, mrIds: ['github-acme/app-4801'] },
      });

      expect(unparkResponse.statusCode).toBe(200);
      expect(unparkResponse.json()).toEqual({
        success: true,
        unparked: ['github-acme/app-4801'],
        notFound: [],
      });

      const listResponse = await app.inject({
        method: 'GET',
        url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_PATH)}`,
      });
      const payload = listResponse.json();
      expect(payload.parked).toHaveLength(0);
      expect(payload.pendingApproval).toHaveLength(1);

      const queueModel = buildReviewQueueModel({
        pendingFix: payload.pendingFix,
        pendingApproval: payload.pendingApproval,
        parked: payload.parked,
        activeJobs: [],
        projectAliases: ['acme/app'],
        nowMs: NOW,
        activeLane: 'dormant',
        authorFilter: null,
        dormantThresholdDays: payload.dormantThresholdDays,
      });

      expect(queueModel.lanes.find((lane) => lane.key === 'dormant')?.count).toBe(1);
      expect(queueModel.lanes.find((lane) => lane.key === 'parked')?.count).toBe(0);
    });

    it('auto-unpark on activity: new push, review completion, or reopened assignment automatically unparks PR #4801', () => {
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      const parkUseCase = new ParkMergeRequestsUseCase(trackingGateway);
      const recordPushUseCase = new RecordPushUseCase(trackingGateway);
      const recordReviewCompletionUseCase = new RecordReviewCompletionUseCase(trackingGateway);
      const trackAssignmentUseCase = new TrackAssignmentUseCase(trackingGateway);

      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-4801')
          .withMrNumber(4801)
          .withProject('acme/app')
          .withPlatform('github')
          .withState('pending-fix')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );

      parkUseCase.execute({ projectPath: PROJECT_PATH, mrIds: ['github-acme/app-4801'] });
      expect(
        trackingGateway.getById(PROJECT_PATH, 'github-acme/app-4801')?.parkedAt,
      ).not.toBeNull();

      const afterPush = recordPushUseCase.execute({
        projectPath: PROJECT_PATH,
        mrNumber: 4801,
        platform: 'github',
      });
      expect(afterPush?.parkedAt).toBeNull();

      parkUseCase.execute({ projectPath: PROJECT_PATH, mrIds: ['github-acme/app-4801'] });
      const afterReview = recordReviewCompletionUseCase.execute({
        projectPath: PROJECT_PATH,
        mrId: 'github-acme/app-4801',
        reviewData: {
          type: 'followup',
          durationMs: 1000,
          score: 8,
          blocking: 0,
          warnings: 0,
          verdict: 'ready',
          grade: 'A',
        },
      });
      expect(afterReview?.parkedAt).toBeNull();

      parkUseCase.execute({ projectPath: PROJECT_PATH, mrIds: ['github-acme/app-4801'] });
      const afterReassign = trackAssignmentUseCase.execute({
        projectPath: PROJECT_PATH,
        mrInfo: {
          mrNumber: 4801,
          title: 'Reopened feature',
          url: 'https://github.com/acme/app/pull/4801',
          project: 'acme/app',
          platform: 'github',
          sourceBranch: 'feat/reopened',
          targetBranch: 'main',
        },
        assignedBy: { username: 'reviewer' },
        author: { username: 'thomas', displayName: null },
      });
      expect(afterReassign.parkedAt).toBeNull();
    });

    it('bulk park by author: parks all 12 of @thomas dormant PRs into Parquées with zero platform calls and reversible undo', async () => {
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      const thomasIds: string[] = [];
      for (let index = 0; index < 12; index += 1) {
        const id = `github-acme/app-${5000 + index}`;
        thomasIds.push(id);
        trackingGateway.create(
          PROJECT_PATH,
          new TrackedMrBuilder()
            .withId(id)
            .withMrNumber(5000 + index)
            .withProject('acme/app')
            .withPlatform('github')
            .withAuthor({ username: 'thomas', displayName: null })
            .withState('pending-approval')
            .withCreatedAt(daysAgo(60))
            .withLastReviewAt(daysAgo(45))
            .build(),
        );
      }

      const app = await createTrackingApp(trackingGateway);
      const parkResponse = await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/park',
        payload: { projectPath: PROJECT_PATH, mrIds: thomasIds },
      });

      expect(parkResponse.statusCode).toBe(200);
      expect(parkResponse.json().parked).toHaveLength(12);

      const afterPark = (
        await app.inject({
          method: 'GET',
          url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_PATH)}`,
        })
      ).json();
      expect(afterPark.parked).toHaveLength(12);
      expect(afterPark.pendingApproval).toHaveLength(0);

      const undoResponse = await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/unpark',
        payload: { projectPath: PROJECT_PATH, mrIds: thomasIds },
      });
      expect(undoResponse.json().unparked).toHaveLength(12);

      const afterUndo = (
        await app.inject({
          method: 'GET',
          url: `/api/mr-tracking?path=${encodeURIComponent(PROJECT_PATH)}`,
        })
      ).json();
      expect(afterUndo.parked).toHaveLength(0);
      expect(afterUndo.pendingApproval).toHaveLength(12);
    });
  });

  describe('Team visibility', () => {
    it('team dormant jump: @thomas card shows 12 dormantes as a clickable jump to Dormantes filtered by @thomas', () => {
      setLanguage('fr');
      const insightsData = {
        isEmpty: false,
        developers: [
          {
            developerName: 'thomas',
            title: 'architect',
            overallLevel: 7,
            categoryLevels: {
              quality: { level: 7, trend: 'stable' },
              responsiveness: { level: 4, trend: 'stable' },
              codeVolume: { level: 6, trend: 'stable' },
              iteration: { level: 7, trend: 'stable' },
            },
            topPriority: 'responsiveness',
            reviewCount: 20,
            metrics: { averageBlocking: 0.2, averageAdditions: 300, firstReviewQualityRate: 0.7 },
          },
        ],
        team: {
          developerCount: 1,
          totalReviewCount: 20,
          averageLevels: { quality: 7, responsiveness: 4, codeVolume: 6, iteration: 7 },
          strengths: [],
          weaknesses: [],
          tips: [],
        },
        aiInsights: null,
        hasNewReviewsSinceAiGeneration: false,
      };

      const queueRows = [
        { lane: 'fix', author: { username: 'thomas' } },
        ...Array.from({ length: 12 }, () => ({
          lane: 'dormant',
          author: { username: 'thomas' },
        })),
        { lane: 'parked', author: { username: 'thomas' } },
      ];

      const teamModel = buildTeamViewModel(insightsData, queueRows, NOW);
      expect(teamModel.members[0]?.waiting.dormant).toBe(12);

      const html = renderTeamViewHtml(teamModel, t);
      expect(html).toContain('12 dormantes');
      expect(html).toContain(
        'data-action="filter-member" data-author="thomas" data-lane="dormant"',
      );
    });
  });

  describe('Polite platform closing (explicit opt-in)', () => {
    it('polite batch close: confirmation modal lists context + pre-filled message, and confirms closing 2 PRs with custom message leaving branches untouched', async () => {
      setLanguage('fr');
      const modalModel = buildDormantCloseModalModel({
        author: 'thomas',
        count: 2,
        repository: 'acme/app',
        platform: 'github',
        mrIds: ['github-acme/app-5101', 'github-acme/app-5102'],
        language: 'fr',
      });
      const modalHtml = renderDormantCloseModalHtml(modalModel, t);
      expect(modalHtml).toContain('thomas');
      expect(modalHtml).toContain('2');
      expect(modalHtml).toContain('acme/app');
      expect(modalModel.defaultComment.toLowerCase()).toContain('branche');

      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-5101')
          .withMrNumber(5101)
          .withProject('acme/app')
          .withPlatform('github')
          .withAuthor({ username: 'thomas', displayName: null })
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-5102')
          .withMrNumber(5102)
          .withProject('acme/app')
          .withPlatform('github')
          .withAuthor({ username: 'thomas', displayName: null })
          .withState('pending-fix')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );

      const commentGateway = new StubNoteCommentPostGateway();
      const closeGateway = new StubReviewRequestCloseGateway();
      const app = await createTrackingApp(trackingGateway, 30, {
        noteCommentPostGateway: commentGateway,
        reviewRequestCloseGateway: closeGateway,
      });

      const customComment = 'Fermée pour inactivité — la branche Git reste intacte.';
      const response = await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/close-dormant',
        payload: {
          projectPath: PROJECT_PATH,
          mrIds: ['github-acme/app-5101', 'github-acme/app-5102'],
          comment: customComment,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        success: true,
        closed: [5101, 5102],
        failed: [],
        error: null,
      });
      expect(commentGateway.calls).toEqual([
        { projectPath: 'acme/app', mrNumber: 5101, body: customComment },
        { projectPath: 'acme/app', mrNumber: 5102, body: customComment },
      ]);
      expect(closeGateway.calls).toEqual([
        { projectPath: 'acme/app', mrNumber: 5101 },
        { projectPath: 'acme/app', mrNumber: 5102 },
      ]);
      expect(trackingGateway.getById(PROJECT_PATH, 'github-acme/app-5101')?.state).toBe('closed');
      expect(trackingGateway.getById(PROJECT_PATH, 'github-acme/app-5102')?.state).toBe('closed');
      await app.close();
    });

    it('partial close failure: closes 1 PR, leaves rejected PR in Dormantes, and returns exact French error message', async () => {
      const trackingGateway = new InMemoryReviewRequestTrackingGateway();
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-5201')
          .withMrNumber(5201)
          .withProject('acme/app')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );
      trackingGateway.create(
        PROJECT_PATH,
        new TrackedMrBuilder()
          .withId('github-acme/app-5202')
          .withMrNumber(5202)
          .withProject('acme/app')
          .withPlatform('github')
          .withState('pending-approval')
          .withCreatedAt(daysAgo(60))
          .withLastReviewAt(daysAgo(45))
          .build(),
      );

      const commentGateway = new StubNoteCommentPostGateway();
      const closeGateway = new StubReviewRequestCloseGateway();
      closeGateway.failFor(5202, new Error('API rate limit'));
      const app = await createTrackingApp(trackingGateway, 30, {
        noteCommentPostGateway: commentGateway,
        reviewRequestCloseGateway: closeGateway,
      });

      const response = await app.inject({
        method: 'POST',
        url: '/api/mr-tracking/close-dormant',
        payload: {
          projectPath: PROJECT_PATH,
          mrIds: ['github-acme/app-5201', 'github-acme/app-5202'],
          comment: 'Closing inactive PR, branch preserved.',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        success: false,
        closed: [5201],
        failed: [5202],
        error: 'Impossible de fermer certaines pull requests sur la plateforme',
      });
      expect(trackingGateway.getById(PROJECT_PATH, 'github-acme/app-5201')?.state).toBe('closed');
      expect(trackingGateway.getById(PROJECT_PATH, 'github-acme/app-5202')?.state).toBe(
        'pending-approval',
      );
      await app.close();
    });
  });
});
