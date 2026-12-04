import type { ShellPreferencesGateway } from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import type { ShellChromePresenter } from '@/frontend/modules/shellChrome/interface-adapters/presenters/shellChrome.presenter.js';
import {
  languageToggleView,
  textSizeToggleView,
} from '@/frontend/modules/shellChrome/interface-adapters/views/shellChrome.view.js';
import type { CycleTextSizeUseCase } from '@/frontend/modules/shellChrome/usecases/cycleTextSize.usecase.js';
import type { ResolveStartupLanguageUseCase } from '@/frontend/modules/shellChrome/usecases/resolveStartupLanguage.usecase.js';
import type { ToggleLanguageUseCase } from '@/frontend/modules/shellChrome/usecases/toggleLanguage.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionRoot, DelegatedEvent } from '@/frontend/shared/foundation/domSeam.js';
import type { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf, targetMatchesWithin } from '@/frontend/shared/shell/shellElement.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';

const POPOVER_CONTAINERS = ['.health', '.project-switcher', '.capacity-popover-wrap'];

export type ShellChromeRegions = {
  /** The page: receives the clicks outside the popovers and the `Escape` key. */
  readonly page: ActionRoot;
  /** `<html>`: carries `lang` and `data-text-size`. */
  readonly root: ShellElement;
  readonly languageSlot: ShellElement;
  readonly textSizeSlot: ShellElement;
  readonly logsButton: ShellElement;
  readonly costsButton: ShellElement;
  readonly settingsButton: ShellElement;
  readonly settingsLabel: ShellElement;
};

export type ShellChromeControllerDependencies = {
  resolveStartupLanguage: ResolveStartupLanguageUseCase;
  toggleLanguage: ToggleLanguageUseCase;
  cycleTextSize: CycleTextSizeUseCase;
  shellPreferences: ShellPreferencesGateway;
  presenter: ShellChromePresenter;
  languageSwitch: LanguageSwitch;
  popovers: ShellPopovers;
};

function labelButton(button: ShellElement, label: string): void {
  button.setAttribute('aria-label', label);
  button.setAttribute('title', label);
}

export class ShellChromeController {
  constructor(private readonly dependencies: ShellChromeControllerDependencies) {}

  mount(regions: ShellChromeRegions): () => void {
    const { languageSwitch, popovers } = this.dependencies;
    let textSize = this.dependencies.shellPreferences.readTextSize();
    const render = (): void => this.render(regions, textSize);
    const applyTextSize = (size: TextSize): void => {
      textSize = size;
      regions.root.dataset.textSize = size;
      render();
    };
    applyTextSize(textSize);
    regions.root.setAttribute('lang', languageSwitch.current());
    const closePopoversOnOutsideClick = (event: DelegatedEvent): void => {
      const insidePopover = POPOVER_CONTAINERS.map((selector) =>
        targetMatchesWithin(event.target, selector),
      );
      if (insidePopover.includes(null) || insidePopover.includes(true)) return;
      if (popovers.anyOpen()) popovers.closeAll();
    };
    const closePopoversOnEscape = (event: DelegatedEvent): void => {
      if (keyOf(event) === 'Escape') popovers.closeAll();
    };
    regions.page.addEventListener('click', closePopoversOnOutsideClick);
    regions.page.addEventListener('keydown', closePopoversOnEscape);
    const stops = [
      languageSwitch.subscribe((language) => {
        regions.root.setAttribute('lang', language);
        render();
      }),
      delegateActions(regions.page, 'click', {
        'toggle-language': () =>
          languageSwitch.change(this.dependencies.toggleLanguage.execute(languageSwitch.current())),
        'cycle-text-size': () => applyTextSize(this.dependencies.cycleTextSize.execute()),
      }),
      () => regions.page.removeEventListener('click', closePopoversOnOutsideClick),
      () => regions.page.removeEventListener('keydown', closePopoversOnEscape),
    ];
    return () => stops.forEach((stop) => stop());
  }

  /** Applies the server language once it answers (it wins over the stored one). */
  async start(): Promise<void> {
    const language = await this.dependencies.resolveStartupLanguage.execute();
    if (language !== null) this.dependencies.languageSwitch.change(language);
  }

  private render(regions: ShellChromeRegions, textSize: TextSize): void {
    const viewModel = this.dependencies.presenter.present(textSize);
    setHtmlIfChanged(regions.languageSlot, languageToggleView(viewModel.languageToggle));
    setHtmlIfChanged(regions.textSizeSlot, textSizeToggleView(viewModel.textSizeToggle));
    labelButton(regions.logsButton, viewModel.headerLabels.logs);
    labelButton(regions.costsButton, viewModel.headerLabels.costs);
    labelButton(regions.settingsButton, viewModel.headerLabels.settings);
    regions.settingsLabel.textContent = viewModel.headerLabels.settingsButton;
  }
}
