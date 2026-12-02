import { ShellChromeController } from '@/frontend/modules/shellChrome/interface-adapters/controllers/shellChrome.controller.js';
import { LanguageSettingHttpGateway } from '@/frontend/modules/shellChrome/interface-adapters/gateways/languageSetting.http.gateway.js';
import { ShellPreferencesStorageGateway } from '@/frontend/modules/shellChrome/interface-adapters/gateways/shellPreferences.storage.gateway.js';
import { ShellChromePresenter } from '@/frontend/modules/shellChrome/interface-adapters/presenters/shellChrome.presenter.js';
import { CycleTextSizeUseCase } from '@/frontend/modules/shellChrome/usecases/cycleTextSize.usecase.js';
import { ResolveStartupLanguageUseCase } from '@/frontend/modules/shellChrome/usecases/resolveStartupLanguage.usecase.js';
import { ToggleLanguageUseCase } from '@/frontend/modules/shellChrome/usecases/toggleLanguage.usecase.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';

export type ShellChromeModuleDependencies = {
  httpClient: HttpClient;
  storage: BrowserStorage;
  translator: Translator;
  languageSwitch: LanguageSwitch;
  popovers: ShellPopovers;
};

export function composeShellChrome(
  dependencies: ShellChromeModuleDependencies,
): ShellChromeController {
  const shellPreferences = new ShellPreferencesStorageGateway(dependencies.storage);
  const languageSetting = new LanguageSettingHttpGateway(dependencies.httpClient);
  return new ShellChromeController({
    resolveStartupLanguage: new ResolveStartupLanguageUseCase(languageSetting, shellPreferences),
    toggleLanguage: new ToggleLanguageUseCase(shellPreferences, languageSetting),
    cycleTextSize: new CycleTextSizeUseCase(shellPreferences),
    shellPreferences,
    presenter: new ShellChromePresenter(dependencies.translator),
    languageSwitch: dependencies.languageSwitch,
    popovers: dependencies.popovers,
  });
}
