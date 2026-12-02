import { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { CourtroomCanvasController } from '@/frontend/modules/tribunal/interface-adapters/controllers/courtroomCanvas.controller.js';
import type {
  TribunalCrossViewPorts,
  TribunalEnvironment,
  TribunalShellPorts,
} from '@/frontend/modules/tribunal/interface-adapters/controllers/tribunal.controller.js';
import { TribunalController } from '@/frontend/modules/tribunal/interface-adapters/controllers/tribunal.controller.js';
import { TribunalHttpGateway } from '@/frontend/modules/tribunal/interface-adapters/gateways/tribunal.http.gateway.js';
import { TribunalLiveEventsRealtimeGateway } from '@/frontend/modules/tribunal/interface-adapters/gateways/tribunalLiveEvents.realtime.gateway.js';
import { CourtroomAvatarPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomAvatar.presenter.js';
import { CourtroomFramePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomFrame.presenter.js';
import { HearingTextPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/hearingText.presenter.js';
import { TribunalPagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPage.presenter.js';
import { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import { TribunalSidePanelPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalSidePanel.presenter.js';
import { TribunalStagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalStage.presenter.js';
import { FollowTribunalProjectUseCase } from '@/frontend/modules/tribunal/usecases/followTribunalProject.usecase.js';
import { OpenTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/openTribunalHearing.usecase.js';
import { RefreshTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalHearing.usecase.js';
import { RefreshTribunalLiveStateUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalLiveState.usecase.js';
import { SteerCourtroomUseCase } from '@/frontend/modules/tribunal/usecases/steerCourtroom.usecase.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { ImageLoader } from '@/frontend/shared/foundation/paintCanvasSeam.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type TribunalModuleDependencies<Image> = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  scheduler: Scheduler;
  translator: Translator;
  animationFrames: AnimationFrames;
  images: ImageLoader<Image>;
  /** `window.devicePixelRatio`. */
  pixelRatio: () => number;
  shell: TribunalShellPorts;
  crossView: TribunalCrossViewPorts;
  environment: TribunalEnvironment<Image>;
};

export function composeTribunal<Image>(
  dependencies: TribunalModuleDependencies<Image>,
): TribunalController<Image> {
  const session = new TribunalSession();
  const gateway = new TribunalHttpGateway(dependencies.httpClient);
  const text = new HearingTextPresenter(dependencies.translator);
  const portraits = new TribunalPortraitPresenter();
  return new TribunalController({
    session,
    followProject: new FollowTribunalProjectUseCase(session),
    refreshLiveState: new RefreshTribunalLiveStateUseCase(gateway, session),
    refreshHearing: new RefreshTribunalHearingUseCase(gateway, session),
    openHearing: new OpenTribunalHearingUseCase(session),
    steer: new SteerCourtroomUseCase(session),
    liveEvents: new TribunalLiveEventsRealtimeGateway(dependencies.realtimeClient),
    presenter: new TribunalPagePresenter(
      text,
      new TribunalStagePresenter(text, portraits),
      new TribunalSidePanelPresenter(text, portraits),
    ),
    canvas: new CourtroomCanvasController({
      presenter: new CourtroomFramePresenter(
        dependencies.translator,
        new CourtroomAvatarPresenter(),
        portraits,
      ),
      animationFrames: dependencies.animationFrames,
      images: dependencies.images,
      pixelRatio: dependencies.pixelRatio,
    }),
    scheduler: dependencies.scheduler,
    shell: dependencies.shell,
    crossView: dependencies.crossView,
    environment: dependencies.environment,
  });
}
