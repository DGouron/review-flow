import type { ActiveProject } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { SidePanelState } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import { INITIAL_SIDE_PANEL } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import { EmberAvatarController } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberAvatar.controller.js';
import type { EmberChatRegions } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberChat.controller.js';
import { EmberChatController } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberChat.controller.js';
import type { MergeRequestSheetRegions } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/mergeRequestSheet.controller.js';
import { MergeRequestSheetController } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/mergeRequestSheet.controller.js';
import type { SidePanelRegions } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/sidePanel.controller.js';
import { SidePanelController } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/sidePanel.controller.js';
import { EmberAnswerHttpGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/emberAnswer.http.gateway.js';
import { MergeRequestTrackingHttpGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/mergeRequestTracking.http.gateway.js';
import { PullRequestBriefHttpGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/pullRequestBrief.http.gateway.js';
import { PullRequestSelectionRealtimeGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/pullRequestSelection.realtime.gateway.js';
import { EmberContextPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberContext.presenter.js';
import { EmberConversationPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberConversation.presenter.js';
import { EmberFlamePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberFlame.presenter.js';
import { MergeRequestChartsPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestCharts.presenter.js';
import { MergeRequestSheetPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestSheet.presenter.js';
import { PullRequestBriefPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestBrief.presenter.js';
import { PullRequestDetailPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestDetail.presenter.js';
import { SidePanelPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/sidePanel.presenter.js';
import { TrackingNoticePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/trackingNotice.presenter.js';
import { ApproveMergeRequestUseCase } from '@/frontend/modules/pullRequestDetail/usecases/approveMergeRequest.usecase.js';
import { AskEmberUseCase } from '@/frontend/modules/pullRequestDetail/usecases/askEmber.usecase.js';
import { ExplainPullRequestUseCase } from '@/frontend/modules/pullRequestDetail/usecases/explainPullRequest.usecase.js';
import { LoadMergeRequestTokenUsageUseCase } from '@/frontend/modules/pullRequestDetail/usecases/loadMergeRequestTokenUsage.usecase.js';
import { OpenMergeRequestSheetUseCase } from '@/frontend/modules/pullRequestDetail/usecases/openMergeRequestSheet.usecase.js';
import { ToggleAutoFollowupUseCase } from '@/frontend/modules/pullRequestDetail/usecases/toggleAutoFollowup.usecase.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { Notifier, SessionActivity } from '@/frontend/shared/shell/activityPorts.js';
import type { ClipboardWriter, IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ExplainingPullRequestsPort } from '@/frontend/shared/shell/explainingPullRequests.js';
import type { NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection, Repository } from '@/frontend/shared/shell/projectSelection.js';
import {
  loadedProjectConfig,
  selectedProjectPath,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';
import type { TextStreamClient } from '@/frontend/shared/stream/textStream.js';

export type PullRequestDetailModuleDependencies = {
  readonly httpClient: HttpClient;
  readonly textStreamClient: TextStreamClient;
  readonly scheduler: Scheduler;
  readonly translator: Translator;
  readonly animationFrames: AnimationFrames;
  readonly language: ReadableValue<Language>;
  readonly navigation: NavigationPort;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly repositories: ReadableValue<readonly Repository[]>;
  readonly intents: ShellIntents;
  readonly explainingPullRequests: ExplainingPullRequestsPort;
  readonly sessionActivity: SessionActivity;
  readonly notifier: Notifier;
  readonly clipboard: ClipboardWriter;
  readonly dialogs: BrowserDialogs;
  readonly icons: IconRenderer;
  /** Resolves a CSS custom property on the Ember avatar canvas. */
  readonly readCssVariable: (name: string) => string;
  readonly pixelRatio: () => number;
};

export type PullRequestDetailRegions = {
  readonly sidePanel: SidePanelRegions;
  readonly emberChat: EmberChatRegions;
  readonly mergeRequestSheet: MergeRequestSheetRegions;
};

/** Instantiates the PR detail drawer, Ember and the merge request sheet. */
export function composePullRequestDetail(dependencies: PullRequestDetailModuleDependencies) {
  const { httpClient, translator, scheduler } = dependencies;
  const trackingGateway = new MergeRequestTrackingHttpGateway(httpClient);
  const activeProject: ActiveProject = {
    path: () => selectedProjectPath(dependencies.projectSelection.current()),
    config: () => loadedProjectConfig(dependencies.projectSelection.current()),
  };
  const state = new ObservableValue<SidePanelState>(INITIAL_SIDE_PANEL);
  const noticePresenter = new TrackingNoticePresenter(translator);
  const briefPresenter = new PullRequestBriefPresenter(translator);
  const emberChat = new EmberChatController({
    askEmber: new AskEmberUseCase(new EmberAnswerHttpGateway(dependencies.textStreamClient)),
    presenter: new EmberContextPresenter(translator),
    conversationPresenter: new EmberConversationPresenter(translator),
    avatar: new EmberAvatarController({
      presenter: new EmberFlamePresenter(),
      animationFrames: dependencies.animationFrames,
      readCssVariable: dependencies.readCssVariable,
    }),
    state,
    navigation: dependencies.navigation,
    language: dependencies.language,
    projectSelection: dependencies.projectSelection,
    repositories: dependencies.repositories,
  });
  const sheet = new MergeRequestSheetController({
    openSheet: new OpenMergeRequestSheetUseCase(trackingGateway, activeProject),
    loadTokenUsage: new LoadMergeRequestTokenUsageUseCase(trackingGateway),
    approve: new ApproveMergeRequestUseCase(trackingGateway),
    presenter: new MergeRequestSheetPresenter(translator),
    chartsPresenter: new MergeRequestChartsPresenter(translator),
    noticePresenter,
    projectSelection: dependencies.projectSelection,
    scheduler,
    animationFrames: dependencies.animationFrames,
    pixelRatio: dependencies.pixelRatio,
    intents: dependencies.intents,
    sessionActivity: dependencies.sessionActivity,
    dialogs: dependencies.dialogs,
    icons: dependencies.icons,
  });
  const sidePanel = new SidePanelController({
    state,
    explainPullRequest: new ExplainPullRequestUseCase(
      new PullRequestBriefHttpGateway(httpClient, scheduler),
      state,
      activeProject,
      dependencies.sessionActivity,
    ),
    selectionRequests: new PullRequestSelectionRealtimeGateway(
      dependencies.intents.openPullRequestDetail,
    ),
    toggleAutoFollowup: new ToggleAutoFollowupUseCase(trackingGateway),
    sidePanelPresenter: new SidePanelPresenter(translator),
    detailPresenter: new PullRequestDetailPresenter(translator, briefPresenter),
    briefPresenter,
    noticePresenter,
    language: dependencies.language,
    navigation: dependencies.navigation,
    projectSelection: dependencies.projectSelection,
    intents: dependencies.intents,
    explainingPullRequests: dependencies.explainingPullRequests,
    notifier: dependencies.notifier,
    clipboard: dependencies.clipboard,
    dialogs: dependencies.dialogs,
    icons: dependencies.icons,
    ember: { ask: (question) => void emberChat.ask(question) },
    sheet,
  });
  return {
    mount(regions: PullRequestDetailRegions): () => void {
      const stops = [
        emberChat.mount(regions.emberChat),
        sheet.mount(regions.mergeRequestSheet),
        sidePanel.mount(regions.sidePanel),
      ];
      return () => stops.forEach((stop) => stop());
    },
  };
}
