import type { FastifyRequest, FastifyReply } from 'fastify';
import { vi } from 'vitest';

import type { RepositoryConfig } from '@/config/loader.js';
import type { QualityGrade } from '@/modules/shared-kernel/entities/reviewVerdict/reviewVerdict.js';
import { ReviewEventBuilder } from '@/tests/builders/reviewEvent.builder.js';

const mockConfig = {
  server: { port: 3000 },
  user: {
    gitlabUsername: 'claude-bot',
    githubUsername: 'claude-bot',
  },
  queue: { maxConcurrent: 1, deduplicationWindowMs: 60000 },
  repositories: [],
};

const mockRepoConfig: RepositoryConfig = {
  name: 'test-project',
  platform: 'gitlab',
  localPath: '/home/user/projects/test-project',
  remoteUrl: 'https://gitlab.com/test-org/test-project.git',
  skill: 'review-front',
  enabled: true,
};

vi.mock('@/config/loader.js', () => ({
  loadConfig: vi.fn(() => mockConfig),
  findRepositoryByProjectPath: vi.fn(() => mockRepoConfig),
}));

vi.mock('@/security/verifier.js', () => ({
  verifyGitLabSignature: vi.fn(() => ({ valid: true })),
  getGitLabEventType: vi.fn(() => 'Merge Request Hook'),
  getGitLabEventUuid: vi.fn(() => undefined),
}));

vi.mock('@/frameworks/queue/pQueueAdapter.js', () => ({
  createJobId: vi.fn(() => 'gitlab-test-org/test-project-42'),
  enqueueReview: vi.fn(() => Promise.resolve(true)),
  updateJobProgress: vi.fn(),
  cancelJob: vi.fn(),
}));

vi.mock('@/claude/invoker.js', () => ({
  invokeClaudeReview: vi.fn(),
  sendNotification: vi.fn(),
}));

vi.mock('@/main/websocket.js', () => ({
  startWatchingReviewContext: vi.fn(),
  stopWatchingReviewContext: vi.fn(),
}));

vi.mock('@/config/projectConfig.js', () => ({
  loadProjectConfig: vi.fn(() => null),
  getProjectAgents: vi.fn(() => null),
  getProjectAgentsOrFocusDefaults: vi.fn(() => null),
  getFollowupAgents: vi.fn(() => null),
  getProjectLanguage: vi.fn(() => 'en'),
}));

vi.mock(
  '@/modules/review-execution/interface-adapters/gateways/reviewContext.fileSystem.gateway.js',
  () => ({
    ReviewContextFileSystemGateway: vi.fn().mockImplementation(() => ({
      create: vi.fn(),
      read: vi.fn(() => null),
      delete: vi.fn(() => ({ deleted: true })),
      updateProgress: vi.fn(),
    })),
  }),
);

vi.mock(
  '@/modules/platform-integration/interface-adapters/gateways/threadFetch.gitlab.gateway.js',
  () => ({
    GitLabThreadFetchGateway: vi.fn().mockImplementation(() => ({
      fetchThreads: vi.fn(() => []),
    })),
    defaultGitLabExecutor: vi.fn(),
    defaultGitLabArgvExecutor: vi.fn(),
  }),
);

vi.mock(
  '@/modules/platform-integration/interface-adapters/gateways/diffMetadataFetch.gitlab.gateway.js',
  () => ({
    GitLabDiffMetadataFetchGateway: vi.fn().mockImplementation(() => ({
      fetchDiffMetadata: vi.fn(() => undefined),
    })),
  }),
);

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { findRepositoryByProjectPath } from '@/config/loader.js';
import { enqueueReview } from '@/frameworks/queue/pQueueAdapter.js';
import { MEMBER_ACCESS_LEVELS } from '@/modules/platform-integration/entities/memberAccess/memberAccess.js';
import type { WebhookEvent } from '@/modules/platform-integration/entities/webhookEvent/webhookEvent.js';
import {
  handleGitLabWebhook,
  extractBaseUrl,
  buildGitLabReviewProcessor,
} from '@/modules/platform-integration/interface-adapters/controllers/webhook/gitlab.controller.js';
import { GuardDiffSizeUseCase } from '@/modules/platform-integration/usecases/guardDiffSize.usecase.js';
import { IsTrustedActorUseCase } from '@/modules/platform-integration/usecases/isTrustedActor.usecase.js';
import {
  processWebhook,
  type ProcessWebhookResult,
} from '@/modules/platform-integration/usecases/processWebhook.usecase.js';
import type { ExecuteReviewResult } from '@/modules/review-execution/usecases/executeReview.usecase.js';
import { GateClaudeInvocationUseCase } from '@/modules/review-execution/usecases/gateClaudeInvocation.usecase.js';
import type { HandleCloseResult } from '@/modules/review-execution/usecases/handleClose.usecase.js';
import { ResolveAuditScopeUseCase } from '@/modules/review-execution/usecases/resolveAuditScope.usecase.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';
import { CheckFollowupNeededUseCase } from '@/modules/tracking/usecases/tracking/checkFollowupNeeded.usecase.js';
import { HandlePlatformApprovalUseCase } from '@/modules/tracking/usecases/tracking/handlePlatformApproval.usecase.js';
import { RecordBypassUseCase } from '@/modules/tracking/usecases/tracking/recordBypass.usecase.js';
import { RecordPushUseCase } from '@/modules/tracking/usecases/tracking/recordPush.usecase.js';
import { RecordReviewCompletionUseCase } from '@/modules/tracking/usecases/tracking/recordReviewCompletion.usecase.js';
import { RecordSizeBlockUseCase } from '@/modules/tracking/usecases/tracking/recordSizeBlock.usecase.js';
import { SyncThreadsUseCase } from '@/modules/tracking/usecases/tracking/syncThreads.usecase.js';
import { TrackAssignmentUseCase } from '@/modules/tracking/usecases/tracking/trackAssignment.usecase.js';
import { TransitionStateUseCase } from '@/modules/tracking/usecases/tracking/transitionState.usecase.js';
import { verifyGitLabSignature, getGitLabEventType } from '@/security/verifier.js';
import { ChangedFileBuilder } from '@/tests/builders/changedFile.builder.js';
import { GitLabMergeRequestEventBuilder } from '@/tests/builders/gitLabEvent.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { StubApprovalRevocationGateway } from '@/tests/stubs/approvalRevocation.stub.js';
import { StubChangedFilesFetchGateway } from '@/tests/stubs/changedFilesFetch.stub.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { StubMemberAccessGateway } from '@/tests/stubs/memberAccess.stub.js';
import { StubNoteCommentPostGateway } from '@/tests/stubs/noteCommentPost.stub.js';
import { StubPendingReviewRequestGateway } from '@/tests/stubs/pendingReviewRequest.stub.js';
import { StubProjectPrinciplesGateway } from '@/tests/stubs/projectPrinciples.stub.js';

function createMockTrackingGateway() {
  const basicMr = new TrackedMrBuilder()
    .withId('gitlab-test-org/test-project-42')
    .withMrNumber(42)
    .withPlatform('gitlab')
    .withProject('test-org/test-project')
    .build();

  return {
    getById: vi.fn((): TrackedMr | null => basicMr),
    getByNumber: vi.fn((): TrackedMr | null => null),
    create: vi.fn(),
    update: vi.fn(),
    getByState: vi.fn(() => []),
    getActiveMrs: vi.fn(() => []),
    remove: vi.fn(() => true),
    archive: vi.fn(() => true),
    recordReviewEvent: vi.fn(),
    recordPush: vi.fn((): TrackedMr | null => null),
    loadTracking: vi.fn(() => null),
    saveTracking: vi.fn(),
  };
}

function createStubContextGateway() {
  return {
    create: vi.fn(() => ({ success: true, filePath: '' })),
    read: vi.fn(() => null),
    delete: vi.fn(() => ({ success: true, deleted: true })),
    exists: vi.fn(() => false),
    getFilePath: vi.fn(() => ''),
    appendAction: vi.fn(() => ({ success: true })),
    updateProgress: vi.fn(() => ({ success: true })),
    setResult: vi.fn(() => ({ success: true })),
    listAll: vi.fn(() => []),
  };
}

function createAcceptAllEnforceBudget() {
  return {
    execute: vi.fn(async () => ({
      accepted: true,
      status: {
        limitUsd: 200,
        consumedUsd: 0,
        remainingUsd: 200,
        percentUsed: 0,
        exceeded: false,
        periodStart: '2026-05-01T00:00:00.000Z',
      },
    })),
  };
}

function createDefaultDeps(
  trackingGateway: ReturnType<typeof createMockTrackingGateway>,
  qualityThreshold: QualityGrade | null = null,
) {
  const threadFetchGateway = { fetchThreads: vi.fn(() => []) };
  const recordPush = new RecordPushUseCase(trackingGateway);
  const transitionState = new TransitionStateUseCase(trackingGateway);
  const checkFollowupNeeded = new CheckFollowupNeededUseCase(trackingGateway);
  const removeWorktree = vi.fn(async () => ({ status: 'removed' as const }));
  const handlePlatformApproval = new HandlePlatformApprovalUseCase(trackingGateway);
  const getQualityThreshold = (): QualityGrade | null => qualityThreshold;
  const handleClose = vi.fn(
    async (): Promise<HandleCloseResult> => ({
      status: 'cleaned',
      jobCancelled: true,
      trackingArchived: true,
      contextDeleted: true,
    }),
  );
  return {
    reviewContextGateway: createStubContextGateway(),
    threadFetchGateway,
    diffMetadataFetchGateway: {
      fetchDiffMetadata: vi.fn(() => ({ baseSha: 'abc', headSha: 'def', startSha: 'ghi' })),
    },
    diffStatsFetchGateway: { fetchDiffStats: vi.fn(() => null) },
    trackAssignment: new TrackAssignmentUseCase(trackingGateway),
    recordCompletion: new RecordReviewCompletionUseCase(trackingGateway),
    recordPush,
    transitionState,
    checkFollowupNeeded,
    syncThreads: new SyncThreadsUseCase(trackingGateway, threadFetchGateway),
    executeReview: vi.fn(
      async (): Promise<ExecuteReviewResult> => ({
        status: 'completed',
        stats: {
          score: 9,
          blocking: 0,
          warnings: 0,
          suggestions: 0,
          threadsOpened: 0,
          threadsClosed: 0,
          durationMs: 1200,
        },
      }),
    ),
    handleClose,
    processWebhook: (event: WebhookEvent): Promise<ProcessWebhookResult> =>
      processWebhook(event, {
        handleClose,
        transitionState,
        recordPush,
        checkFollowupNeeded,
        removeWorktree,
        handlePlatformApproval,
        getQualityThreshold,
        logger: createStubLogger(),
      }),
    enforceBudget: createAcceptAllEnforceBudget(),
    broadcastBudgetExceeded: vi.fn(),
    getRepositories: vi.fn(() => []),
    removeWorktree,
    recordBypass: new RecordBypassUseCase(trackingGateway),
    recordSizeBlock: new RecordSizeBlockUseCase(trackingGateway),
    noteCommentPostGateway: new StubNoteCommentPostGateway(),
    handlePlatformApproval,
    approvalRevocationGateway: new StubApprovalRevocationGateway(),
    getQualityThreshold,
    guardDiffSize: new GuardDiffSizeUseCase({
      changedFilesFetchGateway: new StubChangedFilesFetchGateway(),
    }),
    getMaxDiffLines: (): number => 2000,
    now: (): string => '2026-05-26T12:00:00.000Z',
    projectPrinciplesGateway: new StubProjectPrinciplesGateway(),
    resolveAuditScope: new ResolveAuditScopeUseCase(),
  };
}

describe('handleGitLabWebhook', () => {
  let mockReply: FastifyReply;
  let mockGateway: ReturnType<typeof createMockTrackingGateway>;
  let defaultDeps: ReturnType<typeof createDefaultDeps>;

  const logger = createStubLogger();

  beforeEach(() => {
    vi.clearAllMocks();
    mockReply = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;
    mockGateway = createMockTrackingGateway();
    defaultDeps = createDefaultDeps(mockGateway);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('when MR is merged', () => {
    it('should transition state to merged via gateway', async () => {
      const event = new GitLabMergeRequestEventBuilder().withMergedMergeRequest().build();
      const request = {
        body: event,
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.update).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        'gitlab-test-org/test-project-42',
        expect.objectContaining({ state: 'merged' }),
      );
      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(expect.objectContaining({ status: 'merged' }));
    });
  });

  describe('when MR is approved', () => {
    it('should transition state to approved via gateway', async () => {
      const event = new GitLabMergeRequestEventBuilder().withApprovedAction().build();
      const request = {
        body: event,
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.update).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        'gitlab-test-org/test-project-42',
        expect.objectContaining({ state: 'approved' }),
      );
      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(expect.objectContaining({ status: 'approved' }));
    });
  });

  describe('assignedBy attribution', () => {
    it('should use MR assignee as assignedBy when assignee is present', async () => {
      mockGateway.getById.mockReturnValue(null);
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      event.assignees = [{ username: 'mr-owner', name: 'MR Owner' }];
      event.user = { username: 'reviewer-who-added', name: 'Reviewer Who Added' };

      const request = {
        body: event,
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.create).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        expect.objectContaining({
          assignment: expect.objectContaining({
            username: 'mr-owner',
            displayName: 'MR Owner',
          }),
        }),
      );
    });

    it('should fallback to event.user when no assignee is present', async () => {
      mockGateway.getById.mockReturnValue(null);
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      event.assignees = [];
      event.user = { username: 'webhook-trigger', name: 'Webhook Trigger' };

      const request = {
        body: event,
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.create).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        expect.objectContaining({
          assignment: expect.objectContaining({
            username: 'webhook-trigger',
            displayName: 'Webhook Trigger',
          }),
        }),
      );
    });

    it('should use first assignee when multiple assignees exist', async () => {
      mockGateway.getById.mockReturnValue(null);
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      event.assignees = [
        { username: 'primary-owner', name: 'Primary Owner' },
        { username: 'secondary-owner', name: 'Secondary Owner' },
      ];
      event.user = { username: 'reviewer', name: 'Reviewer' };

      const request = {
        body: event,
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.create).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        expect.objectContaining({
          assignment: expect.objectContaining({
            username: 'primary-owner',
            displayName: 'Primary Owner',
          }),
        }),
      );
    });

    it('should fallback to event.user when assignees field is undefined', async () => {
      mockGateway.getById.mockReturnValue(null);
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      (event as Record<string, unknown>).assignees = undefined;
      event.user = { username: 'fallback-user', name: 'Fallback User' };

      const request = {
        body: event,
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.create).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        expect.objectContaining({
          assignment: expect.objectContaining({
            username: 'fallback-user',
            displayName: 'Fallback User',
          }),
        }),
      );
    });
  });

  describe('dependency injection: handleClose on MR close', () => {
    it('should delegate cleanup to handleClose when MR is closed', async () => {
      const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(defaultDeps.handleClose).toHaveBeenCalledWith({
        platform: 'gitlab',
        projectPath: 'test-org/test-project',
        localPath: '/home/user/projects/test-project',
        mergeRequestNumber: 42,
      });
    });

    it('should delegate the review run to executeReview when a review is enqueued', async () => {
      vi.mocked(enqueueReview).mockImplementation(async (job, callback) => {
        await callback(job, new AbortController().signal);
        return true;
      });

      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(defaultDeps.executeReview).toHaveBeenCalledWith(
        expect.objectContaining({
          platform: 'gitlab',
          isFollowup: false,
          notificationPrefix: 'MR !',
          job: expect.objectContaining({ projectPath: 'test-org/test-project', mrNumber: 42 }),
        }),
      );
    });

    it('should throw to trigger queue retry when executeReview returns failed', async () => {
      defaultDeps.executeReview.mockResolvedValueOnce({ status: 'failed', reason: 'boom' });
      const capturedMessages: string[] = [];
      vi.mocked(enqueueReview).mockImplementation(async (job, callback) => {
        try {
          await callback(job, new AbortController().signal);
        } catch (error) {
          capturedMessages.push(error instanceof Error ? error.message : String(error));
        }
        return true;
      });

      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(capturedMessages).toEqual(['boom']);
    });
  });

  describe('worktree cleanup on close and merge', () => {
    it('maps the handleClose cleanup result onto a 200 cleaned reply on MR close', async () => {
      const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(defaultDeps.handleClose).toHaveBeenCalledWith({
        platform: 'gitlab',
        projectPath: 'test-org/test-project',
        localPath: '/home/user/projects/test-project',
        mergeRequestNumber: 42,
      });
      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'cleaned', mrNumber: 42 }),
      );
    });

    it('calls removeWorktree on MR merge with platform/projectPath/mrNumber identity', async () => {
      const removeWorktree = vi.fn(async () => ({ status: 'removed' as const }));
      const deps = {
        ...defaultDeps,
        removeWorktree,
        processWebhook: (event: WebhookEvent): Promise<ProcessWebhookResult> =>
          processWebhook(event, {
            handleClose: defaultDeps.handleClose,
            transitionState: defaultDeps.transitionState,
            recordPush: defaultDeps.recordPush,
            checkFollowupNeeded: defaultDeps.checkFollowupNeeded,
            removeWorktree,
            handlePlatformApproval: defaultDeps.handlePlatformApproval,
            getQualityThreshold: defaultDeps.getQualityThreshold,
            logger: createStubLogger(),
          }),
      };
      const event = new GitLabMergeRequestEventBuilder().withMergedMergeRequest().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(removeWorktree).toHaveBeenCalledWith(
        expect.objectContaining({
          identity: {
            platform: 'gitlab',
            projectPath: 'test-org/test-project',
            mrNumber: 42,
          },
        }),
      );
      expect(mockReply.status).toHaveBeenCalledWith(200);
    });

    it('keeps webhook response success when handleClose reports a failed cleanup outcome', async () => {
      defaultDeps.handleClose.mockResolvedValueOnce({
        status: 'cleaned',
        jobCancelled: false,
        trackingArchived: false,
        contextDeleted: false,
      });
      const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(expect.objectContaining({ status: 'cleaned' }));
    });
  });

  describe('budget cap gate', () => {
    it('rejects a fresh review and broadcasts budget-exceeded when enforceBudget returns accepted=false', async () => {
      mockGateway.getById.mockReturnValue(null);
      const enforceBudget = {
        execute: vi.fn(async () => ({
          accepted: false,
          status: {
            limitUsd: 200,
            consumedUsd: 200.1,
            remainingUsd: 0,
            percentUsed: 100.05,
            exceeded: true,
            periodStart: '2026-05-01T00:00:00.000Z',
          },
        })),
      };
      const broadcastBudgetExceeded = vi.fn();
      const deps = { ...defaultDeps, enforceBudget, broadcastBudgetExceeded };

      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(enforceBudget.execute).toHaveBeenCalled();
      expect(enqueueReview).not.toHaveBeenCalled();
      expect(broadcastBudgetExceeded).toHaveBeenCalledWith(
        expect.objectContaining({
          mrNumber: 42,
          platform: 'gitlab',
          projectPath: 'test-org/test-project',
          limitUsd: 200,
          consumedUsd: 200.1,
        }),
      );
      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'rejected', reason: 'budget-exceeded' }),
      );
    });

    it('enqueues a fresh review when enforceBudget returns accepted=true', async () => {
      mockGateway.getById.mockReturnValue(null);
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(defaultDeps.enforceBudget.execute).toHaveBeenCalled();
      expect(enqueueReview).toHaveBeenCalled();
      expect(defaultDeps.broadcastBudgetExceeded).not.toHaveBeenCalled();
    });
  });

  describe('review-mode size guard', () => {
    it('persists a sizeBlock on the tracked MR when the review is blocked for size', async () => {
      const changedFilesFetchGateway = new StubChangedFilesFetchGateway();
      changedFilesFetchGateway.setResponse(42, [
        new ChangedFileBuilder()
          .withPath('src/big.ts')
          .withAdditions(2400)
          .withDeletions(200)
          .build(),
      ]);
      const deps = {
        ...defaultDeps,
        guardDiffSize: new GuardDiffSizeUseCase({ changedFilesFetchGateway }),
      };
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(mockGateway.update).toHaveBeenCalledWith(
        expect.any(String),
        'gitlab-test-org/test-project-42',
        expect.objectContaining({
          sizeBlock: expect.objectContaining({ countedLines: 2600, budget: 2000 }),
        }),
      );
      expect(enqueueReview).not.toHaveBeenCalled();
    });
  });

  describe('trusted-actor trigger provenance gate (SPEC-197)', () => {
    function buildGatedDeps(
      memberAccess: StubMemberAccessGateway,
      pendingGateway: StubPendingReviewRequestGateway,
    ) {
      const gateClaudeInvocation = new GateClaudeInvocationUseCase({
        getTriggerMode: () => 'full-auto',
        pendingReviewRequestGateway: pendingGateway,
        enqueue: enqueueReview,
        broadcastPendingChanged: () => {},
        logger,
      });
      return {
        ...defaultDeps,
        gateClaudeInvocation,
        isTrustedActor: new IsTrustedActorUseCase(memberAccess),
      };
    }

    describe('AC1 - reviewer-added gate', () => {
      it('parks pending and never enqueues when the actor is a Reporter', async () => {
        mockGateway.getById.mockReturnValue(null);
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setAccess('reporter-actor', MEMBER_ACCESS_LEVELS.reporter);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
        event.user = { username: 'reporter-actor', name: 'Reporter Actor' };
        const request = { body: event, headers: {} } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(enqueueReview).not.toHaveBeenCalled();
        expect(pendingGateway.saveCount).toBe(1);
        expect(memberAccess.calls).toEqual([
          { projectPath: 'test-org/test-project', username: 'reporter-actor' },
        ]);
      });

      it('enqueues when the actor is a Developer', async () => {
        mockGateway.getById.mockReturnValue(null);
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setAccess('dev-actor', MEMBER_ACCESS_LEVELS.developer);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
        event.user = { username: 'dev-actor', name: 'Dev Actor' };
        const request = { body: event, headers: {} } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(enqueueReview).toHaveBeenCalled();
        expect(pendingGateway.saveCount).toBe(0);
      });
    });

    describe('AC2 - followup / MR-update gate', () => {
      function buildFollowupMr(): TrackedMr {
        return new TrackedMrBuilder()
          .withId('gitlab-test-org/test-project-42')
          .withMrNumber(42)
          .withPlatform('gitlab')
          .withProject('test-org/test-project')
          .withState('pending-review')
          .withOpenThreads(3)
          .withAutoFollowup(true)
          .withLastPushAt('2026-05-26T12:00:00.000Z')
          .withLastReviewAt('2026-05-25T12:00:00.000Z')
          .build();
      }

      it('parks pending and never enqueues a followup from a non-trusted actor', async () => {
        const followupMr = buildFollowupMr();
        mockGateway.getById.mockImplementation(() => followupMr);
        mockGateway.getByNumber.mockImplementation(() => followupMr);
        mockGateway.recordPush.mockImplementation(() => followupMr);
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setAccess('reporter-actor', MEMBER_ACCESS_LEVELS.reporter);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const event = new GitLabMergeRequestEventBuilder().withUpdateAction().build();
        event.user = { username: 'reporter-actor', name: 'Reporter Actor' };
        const request = { body: event, headers: {} } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(enqueueReview).not.toHaveBeenCalled();
        expect(pendingGateway.saveCount).toBe(1);
      });

      it('enqueues a followup from a Developer actor', async () => {
        const followupMr = buildFollowupMr();
        mockGateway.getById.mockImplementation(() => followupMr);
        mockGateway.getByNumber.mockImplementation(() => followupMr);
        mockGateway.recordPush.mockImplementation(() => followupMr);
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setAccess('dev-actor', MEMBER_ACCESS_LEVELS.developer);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const event = new GitLabMergeRequestEventBuilder().withUpdateAction().build();
        event.user = { username: 'dev-actor', name: 'Dev Actor' };
        const request = { body: event, headers: {} } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(enqueueReview).toHaveBeenCalled();
        expect(pendingGateway.saveCount).toBe(0);
      });
    });

    describe('AC4 - fail-closed membership resolution', () => {
      function buildFollowupMr(): TrackedMr {
        return new TrackedMrBuilder()
          .withId('gitlab-test-org/test-project-42')
          .withMrNumber(42)
          .withPlatform('gitlab')
          .withProject('test-org/test-project')
          .withState('pending-review')
          .withOpenThreads(3)
          .withAutoFollowup(true)
          .withLastPushAt('2026-05-26T12:00:00.000Z')
          .withLastReviewAt('2026-05-25T12:00:00.000Z')
          .build();
      }

      function buildNoteEvent(note: string) {
        return {
          object_kind: 'note',
          event_type: 'note',
          user: { username: 'note-author', name: 'Note Author' },
          project: {
            id: 1,
            name: 'test-project',
            path_with_namespace: 'test-org/test-project',
            web_url: 'https://gitlab.com/test-org/test-project',
            git_http_url: 'https://gitlab.com/test-org/test-project.git',
          },
          object_attributes: {
            id: 7,
            note,
            noteable_type: 'MergeRequest',
            noteable_id: 99,
          },
          merge_request: {
            iid: 42,
            title: 'Test MR',
            state: 'opened',
            source_branch: 'feature/test',
            target_branch: 'main',
            url: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
          },
        };
      }

      it('parks a reviewer-added trigger when membership resolution throws', async () => {
        mockGateway.getById.mockReturnValue(null);
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setShouldFail(true);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
        event.user = { username: 'dev-actor', name: 'Dev Actor' };
        const request = { body: event, headers: {} } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(enqueueReview).not.toHaveBeenCalled();
        expect(pendingGateway.saveCount).toBe(1);
      });

      it('parks a followup trigger when membership resolution throws', async () => {
        const followupMr = buildFollowupMr();
        mockGateway.getById.mockImplementation(() => followupMr);
        mockGateway.getByNumber.mockImplementation(() => followupMr);
        mockGateway.recordPush.mockImplementation(() => followupMr);
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setShouldFail(true);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const event = new GitLabMergeRequestEventBuilder().withUpdateAction().build();
        event.user = { username: 'dev-actor', name: 'Dev Actor' };
        const request = { body: event, headers: {} } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(enqueueReview).not.toHaveBeenCalled();
        expect(pendingGateway.saveCount).toBe(1);
      });

      it('parks a note trigger when membership resolution throws', async () => {
        vi.mocked(getGitLabEventType).mockReturnValueOnce('Note Hook');
        const memberAccess = new StubMemberAccessGateway();
        memberAccess.setShouldFail(true);
        const pendingGateway = new StubPendingReviewRequestGateway();
        const deps = buildGatedDeps(memberAccess, pendingGateway);

        const request = {
          body: buildNoteEvent('/bypass-quality "reason here"'),
          headers: {},
        } as unknown as FastifyRequest;

        await handleGitLabWebhook(request, mockReply, logger, deps);

        expect(mockReply.status).toHaveBeenCalledWith(202);
        expect(mockReply.send).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'pending-confirmation', reason: 'untrusted-actor' }),
        );
        expect(mockGateway.update).not.toHaveBeenCalled();
      });
    });
  });

  describe('extractBaseUrl', () => {
    it('returns protocol and host for an HTTPS remote', () => {
      expect(extractBaseUrl('https://gitlab.example.com/group/project.git')).toBe(
        'https://gitlab.example.com',
      );
    });

    it('returns https host for an SSH remote', () => {
      expect(extractBaseUrl('git@gitlab.example.com:group/project.git')).toBe(
        'https://gitlab.example.com',
      );
    });

    it('returns null for a remote that is neither http nor SSH-shaped', () => {
      expect(extractBaseUrl('ftp-only-no-at-no-colon-pattern')).toBeNull();
    });

    it('returns null when the HTTPS URL is malformed', () => {
      expect(extractBaseUrl('http://')).toBeNull();
    });
  });

  describe('request gating before payload parsing', () => {
    it('returns 401 when the GitLab signature is invalid', async () => {
      vi.mocked(verifyGitLabSignature).mockReturnValueOnce({ valid: false, error: 'bad-token' });
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(401);
      expect(mockReply.send).toHaveBeenCalledWith({ error: 'bad-token' });
      expect(enqueueReview).not.toHaveBeenCalled();
    });

    it('never queries the membership gateway when the token is invalid (SPEC-197 AC6)', async () => {
      vi.mocked(verifyGitLabSignature).mockReturnValueOnce({ valid: false, error: 'bad-token' });
      const memberAccess = new StubMemberAccessGateway();
      memberAccess.setAccess('dev-actor', MEMBER_ACCESS_LEVELS.developer);
      const deps = { ...defaultDeps, isTrustedActor: new IsTrustedActorUseCase(memberAccess) };

      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      event.user = { username: 'dev-actor', name: 'Dev Actor' };
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(mockReply.status).toHaveBeenCalledWith(401);
      expect(memberAccess.calls.length).toBe(0);
    });

    it('ignores events that are neither Note Hook nor Merge Request Hook', async () => {
      vi.mocked(getGitLabEventType).mockReturnValueOnce('Pipeline Hook');
      const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-bot').build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'Not a MR event' }),
      );
    });

    it('returns 400 when the merge request payload is not parseable', async () => {
      const request = {
        body: { object_kind: 'merge_request' },
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(400);
      expect(mockReply.send).toHaveBeenCalledWith({ error: 'Invalid webhook payload' });
    });
  });

  describe('Note Hook handling', () => {
    function buildNoteEvent(note: string) {
      return {
        object_kind: 'note',
        event_type: 'note',
        user: { username: 'note-author', name: 'Note Author' },
        project: {
          id: 1,
          name: 'test-project',
          path_with_namespace: 'test-org/test-project',
          web_url: 'https://gitlab.com/test-org/test-project',
          git_http_url: 'https://gitlab.com/test-org/test-project.git',
        },
        object_attributes: {
          id: 7,
          note,
          noteable_type: 'MergeRequest',
          noteable_id: 99,
        },
        merge_request: {
          iid: 42,
          title: 'Test MR',
          state: 'opened',
          source_branch: 'feature/test',
          target_branch: 'main',
          url: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
        },
      };
    }

    beforeEach(() => {
      vi.mocked(getGitLabEventType).mockReturnValue('Note Hook');
    });

    it('ignores a note payload that does not match the note schema', async () => {
      const request = { body: { object_kind: 'note' }, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'Note payload not parseable' }),
      );
    });

    it('ignores a note when the filter rejects it', async () => {
      const body = buildNoteEvent('hello');
      body.object_attributes.noteable_type = 'Issue';
      const request = { body, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(expect.objectContaining({ status: 'ignored' }));
    });

    it('ignores a note when the repository is not configured', async () => {
      vi.mocked(findRepositoryByProjectPath).mockReturnValueOnce(undefined);
      const request = { body: buildNoteEvent('hello'), headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'Repository not configured' }),
      );
    });

    it('records a bypass when the note carries a valid bypass marker', async () => {
      const request = {
        body: buildNoteEvent('/bypass-quality "urgent hotfix"'),
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockGateway.update).toHaveBeenCalledWith(
        '/home/user/projects/test-project',
        'gitlab-test-org/test-project-42',
        expect.objectContaining({ bypass: expect.objectContaining({ reason: 'urgent hotfix' }) }),
      );
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'bypass-recorded' }),
      );
    });

    it('rejects a bypass marker that has no reason and posts an explanation comment', async () => {
      const noteCommentPostGateway = new StubNoteCommentPostGateway();
      const deps = { ...defaultDeps, noteCommentPostGateway };
      const request = {
        body: buildNoteEvent('/bypass-quality'),
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(noteCommentPostGateway.calls).toHaveLength(1);
      expect(noteCommentPostGateway.calls[0]).toEqual(
        expect.objectContaining({ projectPath: 'test-org/test-project', mrNumber: 42 }),
      );
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'bypass-rejected', reason: 'missing-reason' }),
      );
    });

    it('ignores a bypass marker when the MR is not tracked', async () => {
      mockGateway.getById.mockReturnValue(null);
      const request = {
        body: buildNoteEvent('/bypass-quality "reason here"'),
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'MR not tracked' }),
      );
    });

    it('ignores a note that carries no bypass marker', async () => {
      const request = {
        body: buildNoteEvent('just a normal comment'),
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'No bypass marker' }),
      );
    });

    it('parks a note trigger from a non-trusted actor (provenance gate)', async () => {
      const memberAccess = new StubMemberAccessGateway();
      memberAccess.setAccess('note-author', MEMBER_ACCESS_LEVELS.reporter);
      const deps = { ...defaultDeps, isTrustedActor: new IsTrustedActorUseCase(memberAccess) };
      const request = {
        body: buildNoteEvent('/bypass-quality "reason here"'),
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(mockReply.status).toHaveBeenCalledWith(202);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'pending-confirmation', reason: 'untrusted-actor' }),
      );
      expect(mockGateway.update).not.toHaveBeenCalled();
    });

    it('lets a note trigger from a Developer actor proceed past the provenance gate (AC3 positive)', async () => {
      const memberAccess = new StubMemberAccessGateway();
      memberAccess.setAccess('note-author', MEMBER_ACCESS_LEVELS.developer);
      const deps = { ...defaultDeps, isTrustedActor: new IsTrustedActorUseCase(memberAccess) };
      const request = {
        body: buildNoteEvent('/bypass-quality "reason here"'),
        headers: {},
      } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(mockReply.status).not.toHaveBeenCalledWith(202);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'bypass-recorded' }),
      );
    });
  });

  describe('closed MR with unconfigured repository', () => {
    it('acknowledges without cleanup when the repo is not configured', async () => {
      vi.mocked(findRepositoryByProjectPath).mockReturnValueOnce(undefined);
      const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(defaultDeps.handleClose).not.toHaveBeenCalled();
      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'MR closed, repo not configured' }),
      );
    });
  });

  describe('approval quality gate', () => {
    function buildApprovedMr(overrides: Partial<TrackedMr> = {}): TrackedMr {
      return {
        ...new TrackedMrBuilder()
          .withId('gitlab-test-org/test-project-42')
          .withMrNumber(42)
          .withPlatform('gitlab')
          .withProject('test-org/test-project')
          .withState('pending-review')
          .withReviews([new ReviewEventBuilder().withVerdict('changes').withGrade('C').build()])
          .withOpenThreads(0)
          .withBypass(null)
          .build(),
        ...overrides,
      };
    }

    it('revokes the platform approval and posts an FR comment when the quality gate fails', async () => {
      const trackedMr = buildApprovedMr();
      mockGateway.getById.mockReturnValue(trackedMr);
      const approvalRevocationGateway = new StubApprovalRevocationGateway();
      const noteCommentPostGateway = new StubNoteCommentPostGateway();
      const deps = {
        ...createDefaultDeps(mockGateway, 'B'),
        approvalRevocationGateway,
        noteCommentPostGateway,
      };

      const event = new GitLabMergeRequestEventBuilder().withApprovedAction().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(approvalRevocationGateway.calls).toHaveLength(1);
      expect(noteCommentPostGateway.calls).toHaveLength(1);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'unapproved', mrNumber: 42 }),
      );
    });

    it('continues to post the FR comment when revoking the approval throws', async () => {
      const trackedMr = buildApprovedMr();
      mockGateway.getById.mockReturnValue(trackedMr);
      const approvalRevocationGateway = new StubApprovalRevocationGateway();
      approvalRevocationGateway.shouldThrow = true;
      const noteCommentPostGateway = new StubNoteCommentPostGateway();
      const deps = {
        ...createDefaultDeps(mockGateway, 'B'),
        approvalRevocationGateway,
        noteCommentPostGateway,
      };

      const event = new GitLabMergeRequestEventBuilder().withApprovedAction().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(noteCommentPostGateway.calls).toHaveLength(1);
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'unapproved', mrNumber: 42 }),
      );
    });

    it('ignores the approval when the MR is not tracked', async () => {
      mockGateway.getById.mockReturnValue(null);
      const event = new GitLabMergeRequestEventBuilder().withApprovedAction().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'not-found', mrNumber: 42 }),
      );
    });
  });

  describe('followup budget gate', () => {
    function buildFollowupMr(): TrackedMr {
      return new TrackedMrBuilder()
        .withId('gitlab-test-org/test-project-42')
        .withMrNumber(42)
        .withPlatform('gitlab')
        .withProject('test-org/test-project')
        .withState('pending-review')
        .withOpenThreads(3)
        .withAutoFollowup(true)
        .withLastPushAt('2026-05-26T12:00:00.000Z')
        .withLastReviewAt('2026-05-25T12:00:00.000Z')
        .build();
    }

    it('rejects a followup and broadcasts when the budget is exceeded', async () => {
      const followupMr = buildFollowupMr();
      mockGateway.getById.mockReturnValue(followupMr);
      mockGateway.getByNumber.mockReturnValue(followupMr);
      mockGateway.recordPush.mockReturnValue(followupMr);
      const enforceBudget = {
        execute: vi.fn(async () => ({
          accepted: false,
          status: {
            limitUsd: 200,
            consumedUsd: 250,
            remainingUsd: 0,
            percentUsed: 125,
            exceeded: true,
            periodStart: '2026-05-01T00:00:00.000Z',
          },
        })),
      };
      const broadcastBudgetExceeded = vi.fn();
      const deps = { ...defaultDeps, enforceBudget, broadcastBudgetExceeded };

      const event = new GitLabMergeRequestEventBuilder().withUpdateAction().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, deps);

      expect(enqueueReview).not.toHaveBeenCalled();
      expect(broadcastBudgetExceeded).toHaveBeenCalledWith(
        expect.objectContaining({ mrNumber: 42, platform: 'gitlab' }),
      );
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'rejected', reason: 'budget-exceeded' }),
      );
    });

    it('skips the followup when auto-followup is disabled on the MR', async () => {
      const followupMr = new TrackedMrBuilder()
        .withId('gitlab-test-org/test-project-42')
        .withMrNumber(42)
        .withPlatform('gitlab')
        .withProject('test-org/test-project')
        .withState('pending-review')
        .withOpenThreads(3)
        .withAutoFollowup(false)
        .withLastPushAt('2026-05-26T12:00:00.000Z')
        .withLastReviewAt('2026-05-25T12:00:00.000Z')
        .build();
      mockGateway.getById.mockReturnValue(followupMr);
      mockGateway.getByNumber.mockReturnValue(followupMr);
      mockGateway.recordPush.mockReturnValue(followupMr);

      const event = new GitLabMergeRequestEventBuilder().withUpdateAction().build();
      const request = { body: event, headers: {} } as unknown as FastifyRequest;

      await handleGitLabWebhook(request, mockReply, logger, defaultDeps);

      expect(enqueueReview).not.toHaveBeenCalled();
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ignored', reason: 'Auto-followup disabled' }),
      );
    });
  });

  describe('review processor build', () => {
    it('throws when no repository is configured for the job projectPath', async () => {
      vi.mocked(findRepositoryByProjectPath).mockReturnValueOnce(undefined);
      const processor = buildGitLabReviewProcessor(
        defaultDeps,
        logger,
      )({
        id: 'gitlab-test-org/test-project-42',
        platform: 'gitlab',
        projectPath: 'test-org/test-project',
        localPath: '/home/user/projects/test-project',
        mrNumber: 42,
        skill: 'review-front',
        mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
        sourceBranch: 'feature/test',
        targetBranch: 'main',
        jobType: 'review',
      });

      await expect(
        processor(
          {
            id: 'gitlab-test-org/test-project-42',
            platform: 'gitlab',
            projectPath: 'test-org/test-project',
            localPath: '/home/user/projects/test-project',
            mrNumber: 42,
            skill: 'review-front',
            mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
            sourceBranch: 'feature/test',
            targetBranch: 'main',
            jobType: 'review',
          },
          new AbortController().signal,
        ),
      ).rejects.toThrow(/No GitLab repository configured/);
    });

    it('delegates a successful review run to executeReview', async () => {
      mockGateway.getById.mockReturnValue(null);
      const processor = buildGitLabReviewProcessor(
        defaultDeps,
        logger,
      )({
        id: 'gitlab-test-org/test-project-42',
        platform: 'gitlab',
        projectPath: 'test-org/test-project',
        localPath: '/home/user/projects/test-project',
        mrNumber: 42,
        skill: 'review-front',
        mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
        sourceBranch: 'feature/test',
        targetBranch: 'main',
        jobType: 'review',
      });

      await processor(
        {
          id: 'gitlab-test-org/test-project-42',
          platform: 'gitlab',
          projectPath: 'test-org/test-project',
          localPath: '/home/user/projects/test-project',
          mrNumber: 42,
          skill: 'review-front',
          mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
          sourceBranch: 'feature/test',
          targetBranch: 'main',
          jobType: 'review',
        },
        new AbortController().signal,
      );

      expect(defaultDeps.executeReview).toHaveBeenCalledWith(
        expect.objectContaining({ platform: 'gitlab', isFollowup: false }),
      );
    });

    it('throws when executeReview returns failed', async () => {
      defaultDeps.executeReview.mockResolvedValueOnce({ status: 'failed', reason: 'boom' });
      const processor = buildGitLabReviewProcessor(
        defaultDeps,
        logger,
      )({
        id: 'gitlab-test-org/test-project-42',
        platform: 'gitlab',
        projectPath: 'test-org/test-project',
        localPath: '/home/user/projects/test-project',
        mrNumber: 42,
        skill: 'review-front',
        mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
        sourceBranch: 'feature/test',
        targetBranch: 'main',
        jobType: 'review',
      });

      await expect(
        processor(
          {
            id: 'gitlab-test-org/test-project-42',
            platform: 'gitlab',
            projectPath: 'test-org/test-project',
            localPath: '/home/user/projects/test-project',
            mrNumber: 42,
            skill: 'review-front',
            mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
            sourceBranch: 'feature/test',
            targetBranch: 'main',
            jobType: 'review',
          },
          new AbortController().signal,
        ),
      ).rejects.toThrow('boom');
    });
  });
});
