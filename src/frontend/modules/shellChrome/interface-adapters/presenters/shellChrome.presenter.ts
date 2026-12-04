import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import { textSizePercent } from '@/frontend/modules/shellChrome/entities/textSize.js';
import type { ShellChromeViewModel } from '@/frontend/modules/shellChrome/interface-adapters/viewModels/shellChrome.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export class ShellChromePresenter implements Presenter<TextSize, ShellChromeViewModel> {
  constructor(private readonly translator: Translator) {}

  present(textSize: TextSize): ShellChromeViewModel {
    const isFrench = this.translator.language() === 'fr';
    const percent = textSizePercent(textSize);
    return {
      languageToggle: {
        label: this.translator.translate('shellChrome.language.toggle'),
        pressed: isFrench ? 'true' : 'false',
        frenchClassName: isFrench ? 'mono is-active' : 'mono',
        englishClassName: isFrench ? 'mono' : 'mono is-active',
      },
      textSizeToggle: {
        size: textSize,
        percent,
        title: this.translator.translate('shellChrome.textSize.title', {
          label: this.translator.translate(`shellChrome.textSize.${textSize}`),
          percent,
        }),
      },
      headerLabels: {
        logs: this.translator.translate('shellChrome.logs'),
        costs: this.translator.translate('shellChrome.costs'),
        settings: this.translator.translate('shellChrome.settings'),
        settingsButton: this.translator.translate('shellChrome.settingsButton'),
      },
    };
  }
}
