import { PreventiveActionsController } from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/preventiveActions.controller.js';
import type { TeamViewBrowser } from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/teamView.controller.js';
import { TeamViewController } from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/teamView.controller.js';
import { BackfillEventsRealtimeGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/backfillEvents.realtime.gateway.js';
import { ProjectStatsHttpGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/projectStats.http.gateway.js';
import { TeamActionsHttpGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/teamActions.http.gateway.js';
import { TeamIntelligenceHttpGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/teamIntelligence.http.gateway.js';
import { PreventiveActionModalPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/preventiveActionModal.presenter.js';
import { TeamActionPlanPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamActionPlan.presenter.js';
import { TeamContentPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamContent.presenter.js';
import { TeamFlowPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamFlow.presenter.js';
import { TeamHeaderPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamHeader.presenter.js';
import { TeamNoticePresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamNotice.presenter.js';
import { TeamSupportPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamSupport.presenter.js';
import { ApplyPreventiveActionUseCase } from '@/frontend/modules/teamIntelligence/usecases/applyPreventiveAction.usecase.js';
import { BuildTeamBoardUseCase } from '@/frontend/modules/teamIntelligence/usecases/buildTeamBoard.usecase.js';
import { LoadTeamIntelligenceUseCase } from '@/frontend/modules/teamIntelligence/usecases/loadTeamIntelligence.usecase.js';
import { ReloadProjectStatsUseCase } from '@/frontend/modules/teamIntelligence/usecases/reloadProjectStats.usecase.js';
import { ToggleCoReviewerUseCase } from '@/frontend/modules/teamIntelligence/usecases/toggleCoReviewer.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { LoadingTracker, Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { ClipboardWriter, IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { NavigationBadgesPort, ShellViewName } from '@/frontend/shared/shell/navigation.js';
import type { IntentChannel, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection, Repository } from '@/frontend/shared/shell/projectSelection.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { FocusReviewQueueRequest } from '@/frontend/shared/shell/viewSlot.js';

export type TeamIntelligenceModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
  projectSelection: ReadableValue<ProjectSelection>;
  repositories: ReadableValue<readonly Repository[]>;
  navigation: ReadableValue<ShellViewName>;
  navigationBadges: NavigationBadgesPort;
  reviewQueueRows: ReadableValue<readonly ReviewQueueRowSummary[]>;
  focusReviewQueue: IntentChannel<FocusReviewQueueRequest>;
  notifier: Notifier;
  loading: LoadingTracker;
  icons: IconRenderer;
  clipboard: ClipboardWriter;
  browser: TeamViewBrowser;
};

export function composeTeamIntelligence(
  dependencies: TeamIntelligenceModuleDependencies,
): TeamViewController {
  const { translator } = dependencies;
  const teamActionsGateway = new TeamActionsHttpGateway(dependencies.httpClient);
  const noticePresenter = new TeamNoticePresenter(translator);
  return new TeamViewController({
    ...dependencies,
    loadTeamIntelligence: new LoadTeamIntelligenceUseCase(
      new TeamIntelligenceHttpGateway(dependencies.httpClient),
    ),
    reloadProjectStats: new ReloadProjectStatsUseCase(
      new ProjectStatsHttpGateway(dependencies.httpClient),
    ),
    buildTeamBoard: new BuildTeamBoardUseCase(),
    toggleCoReviewer: new ToggleCoReviewerUseCase(teamActionsGateway),
    backfillEvents: new BackfillEventsRealtimeGateway(dependencies.realtimeClient),
    preventiveActions: new PreventiveActionsController({
      applyPreventiveAction: new ApplyPreventiveActionUseCase(teamActionsGateway),
      modalPresenter: new PreventiveActionModalPresenter(translator),
      noticePresenter,
      notifier: dependencies.notifier,
      clipboard: dependencies.clipboard,
    }),
    headerPresenter: new TeamHeaderPresenter(translator),
    contentPresenter: new TeamContentPresenter(
      translator,
      new TeamFlowPresenter(translator),
      new TeamSupportPresenter(translator),
    ),
    actionPlanPresenter: new TeamActionPlanPresenter(translator),
    noticePresenter,
  });
}
