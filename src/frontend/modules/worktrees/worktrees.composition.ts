import { WorktreePoolController } from '@/frontend/modules/worktrees/interface-adapters/controllers/worktreePool.controller.js';
import { ReportRetentionHttpGateway } from '@/frontend/modules/worktrees/interface-adapters/gateways/reportRetention.http.gateway.js';
import { ReviewTitlesRealtimeGateway } from '@/frontend/modules/worktrees/interface-adapters/gateways/reviewTitles.realtime.gateway.js';
import { WorktreePoolHttpGateway } from '@/frontend/modules/worktrees/interface-adapters/gateways/worktreePool.http.gateway.js';
import { WorktreePoolPresenter } from '@/frontend/modules/worktrees/interface-adapters/presenters/worktreePool.presenter.js';
import { ForceWorktreeCleanupUseCase } from '@/frontend/modules/worktrees/usecases/forceWorktreeCleanup.usecase.js';
import { LoadWorktreePoolUseCase } from '@/frontend/modules/worktrees/usecases/loadWorktreePool.usecase.js';
import { PurgeExpiredReportsUseCase } from '@/frontend/modules/worktrees/usecases/purgeExpiredReports.usecase.js';
import { SweepWorktreesUseCase } from '@/frontend/modules/worktrees/usecases/sweepWorktrees.usecase.js';
import type { WorktreePoolMotion } from '@/frontend/shared/browser/worktreePoolMotion.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { Notifier, ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';
import type { NavigationBadgesPort, ShellViewName } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';
import type { WorktreeHealthPort } from '@/frontend/shared/shell/worktreeHealth.js';

export type WorktreesModuleDependencies = {
  httpClient: HttpClient;
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
  navigation: ReadableValue<ShellViewName>;
  navigationBadges: Pick<NavigationBadgesPort, 'publish'>;
  worktreeHealth: Pick<WorktreeHealthPort, 'publish'>;
  notifier: Notifier;
  reviewJobs: ReviewJobsFeed;
  motion: WorktreePoolMotion;
  intents: Pick<ShellIntents, 'reviewFilesChanged'>;
};

export function composeWorktrees(
  dependencies: WorktreesModuleDependencies,
): WorktreePoolController {
  const worktreePoolGateway = new WorktreePoolHttpGateway(dependencies.httpClient);
  return new WorktreePoolController({
    loadPool: new LoadWorktreePoolUseCase(worktreePoolGateway),
    sweepWorktrees: new SweepWorktreesUseCase(worktreePoolGateway),
    forceCleanup: new ForceWorktreeCleanupUseCase(worktreePoolGateway),
    purgeReports: new PurgeExpiredReportsUseCase(
      new ReportRetentionHttpGateway(dependencies.httpClient),
    ),
    reviewTitles: new ReviewTitlesRealtimeGateway(dependencies.reviewJobs),
    presenter: new WorktreePoolPresenter(dependencies.translator),
    scheduler: dependencies.scheduler,
    navigation: dependencies.navigation,
    navigationBadges: dependencies.navigationBadges,
    worktreeHealth: dependencies.worktreeHealth,
    notifier: dependencies.notifier,
    language: dependencies.language,
    motion: dependencies.motion,
    reviewFilesChanged: dependencies.intents.reviewFilesChanged,
  });
}
