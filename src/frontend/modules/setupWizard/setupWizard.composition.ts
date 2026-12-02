import type { SetupWizardEnvironment } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupWizardController } from '@/frontend/modules/setupWizard/interface-adapters/controllers/setupWizard.controller.js';
import { WireframeAvatarController } from '@/frontend/modules/setupWizard/interface-adapters/controllers/wireframeAvatar.controller.js';
import { SetupCompletionStorageGateway } from '@/frontend/modules/setupWizard/interface-adapters/gateways/setupCompletion.storage.gateway.js';
import { SetupRunHttpGateway } from '@/frontend/modules/setupWizard/interface-adapters/gateways/setupRun.http.gateway.js';
import { SetupRunEventsRealtimeGateway } from '@/frontend/modules/setupWizard/interface-adapters/gateways/setupRunEvents.realtime.gateway.js';
import { SetupAnswerFormPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupAnswerForm.presenter.js';
import { SetupWizardPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupWizard.presenter.js';
import { WireframeAvatarPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/wireframeAvatar.presenter.js';
import { HandleSetupStreamLossUseCase } from '@/frontend/modules/setupWizard/usecases/handleSetupStreamLoss.usecase.js';
import { PollSetupProgressUseCase } from '@/frontend/modules/setupWizard/usecases/pollSetupProgress.usecase.js';
import { RecordSetupEventUseCase } from '@/frontend/modules/setupWizard/usecases/recordSetupEvent.usecase.js';
import { RelaunchSetupUseCase } from '@/frontend/modules/setupWizard/usecases/relaunchSetup.usecase.js';
import { StartSetupRunUseCase } from '@/frontend/modules/setupWizard/usecases/startSetupRun.usecase.js';
import { SubmitSetupAnswerUseCase } from '@/frontend/modules/setupWizard/usecases/submitSetupAnswer.usecase.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { EventStreamClient } from '@/frontend/shared/foundation/eventStream.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { StorageChanges } from '@/frontend/shared/foundation/storageChanges.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type SetupWizardModuleDependencies = {
  httpClient: HttpClient;
  eventStreamClient: EventStreamClient;
  storage: BrowserStorage;
  storageChanges: StorageChanges;
  scheduler: Scheduler;
  animationFrames: AnimationFrames;
  translator: Translator;
  environment: SetupWizardEnvironment;
  readCssVariable: (name: string) => string;
  navigate: (url: string) => void;
};

export function composeSetupWizard(
  dependencies: SetupWizardModuleDependencies,
): SetupWizardController {
  const session = new SetupWizardSession(dependencies.environment);
  const setupRunGateway = new SetupRunHttpGateway(dependencies.httpClient);
  const completion = new SetupCompletionStorageGateway(
    dependencies.storage,
    dependencies.storageChanges,
  );
  return new SetupWizardController({
    session,
    startSetupRun: new StartSetupRunUseCase(setupRunGateway, session),
    recordSetupEvent: new RecordSetupEventUseCase(session, completion, dependencies.scheduler),
    handleStreamLoss: new HandleSetupStreamLossUseCase(session),
    pollSetupProgress: new PollSetupProgressUseCase(setupRunGateway, session),
    submitSetupAnswer: new SubmitSetupAnswerUseCase(setupRunGateway, session),
    relaunchSetup: new RelaunchSetupUseCase(setupRunGateway, session),
    runEvents: new SetupRunEventsRealtimeGateway(dependencies.eventStreamClient),
    completion,
    presenter: new SetupWizardPresenter(
      dependencies.translator,
      new SetupAnswerFormPresenter(dependencies.translator),
    ),
    avatar: composeWireframeAvatar(dependencies),
    scheduler: dependencies.scheduler,
    navigate: dependencies.navigate,
  });
}

function composeWireframeAvatar(
  dependencies: SetupWizardModuleDependencies,
): WireframeAvatarController {
  return new WireframeAvatarController({
    presenter: new WireframeAvatarPresenter(),
    animationFrames: dependencies.animationFrames,
    readCssVariable: dependencies.readCssVariable,
  });
}
