import { DEFAULT_GLOBAL_REVIEW_SETTINGS } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { GlobalReviewSettings } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { SettingsController } from '@/frontend/modules/settings/interface-adapters/controllers/settings.controller.js';
import { GlobalReviewSettingsHttpGateway } from '@/frontend/modules/settings/interface-adapters/gateways/globalReviewSettings.http.gateway.js';
import { ProjectSettingsHttpGateway } from '@/frontend/modules/settings/interface-adapters/gateways/projectSettings.http.gateway.js';
import { RepositoryListHttpGateway } from '@/frontend/modules/settings/interface-adapters/gateways/repositoryList.http.gateway.js';
import { SettingsDialogPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/settingsDialog.presenter.js';
import { SlaPreviewPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/slaPreview.presenter.js';
import { ChangeGlobalReviewSettingUseCase } from '@/frontend/modules/settings/usecases/changeGlobalReviewSetting.usecase.js';
import { ChangeInterfaceLanguageUseCase } from '@/frontend/modules/settings/usecases/changeInterfaceLanguage.usecase.js';
import { LoadGlobalReviewSettingsUseCase } from '@/frontend/modules/settings/usecases/loadGlobalReviewSettings.usecase.js';
import { OpenSettingsUseCase } from '@/frontend/modules/settings/usecases/openSettings.usecase.js';
import { PreviewSlaPolicyUseCase } from '@/frontend/modules/settings/usecases/previewSlaPolicy.usecase.js';
import { ReloadRepositoriesUseCase } from '@/frontend/modules/settings/usecases/reloadRepositories.usecase.js';
import { SaveSettingsUseCase } from '@/frontend/modules/settings/usecases/saveSettings.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { LanguagePort } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectSelectionPort,
  RepositoriesPort,
} from '@/frontend/shared/shell/projectSelection.js';
import type { SlaImpactPort } from '@/frontend/shared/shell/slaImpactPreview.js';

export type SettingsModuleDependencies = {
  httpClient: HttpClient;
  translator: Translator;
  language: LanguagePort;
  projectSelection: ProjectSelectionPort;
  repositories: RepositoriesPort;
  notifier: Notifier;
  slaImpactPreview: SlaImpactPort;
};

export function composeSettings(dependencies: SettingsModuleDependencies): SettingsController {
  const projectGateway = new ProjectSettingsHttpGateway(dependencies.httpClient);
  const globalGateway = new GlobalReviewSettingsHttpGateway(dependencies.httpClient);
  const globalSettings = new ObservableValue<GlobalReviewSettings>(DEFAULT_GLOBAL_REVIEW_SETTINGS);
  const loadGlobalReviewSettings = new LoadGlobalReviewSettingsUseCase(
    globalGateway,
    globalSettings,
  );
  const slaPreviewPresenter = new SlaPreviewPresenter(dependencies.translator);
  return new SettingsController({
    openSettings: new OpenSettingsUseCase(projectGateway),
    saveSettings: new SaveSettingsUseCase(projectGateway),
    reloadRepositories: new ReloadRepositoriesUseCase(
      new RepositoryListHttpGateway(dependencies.httpClient),
    ),
    previewSlaPolicy: new PreviewSlaPolicyUseCase(dependencies.slaImpactPreview),
    loadGlobalReviewSettings,
    changeGlobalReviewSetting: new ChangeGlobalReviewSettingUseCase(
      globalGateway,
      globalSettings,
      loadGlobalReviewSettings,
    ),
    changeInterfaceLanguage: new ChangeInterfaceLanguageUseCase(
      globalGateway,
      dependencies.language,
    ),
    dialogPresenter: new SettingsDialogPresenter(dependencies.translator, slaPreviewPresenter),
    slaPreviewPresenter,
    globalSettings,
    projectSelection: dependencies.projectSelection,
    repositories: dependencies.repositories,
    notifier: dependencies.notifier,
  });
}
