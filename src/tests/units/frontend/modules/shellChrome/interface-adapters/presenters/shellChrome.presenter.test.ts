import { ShellChromePresenter } from '@/frontend/modules/shellChrome/interface-adapters/presenters/shellChrome.presenter.js';
import { shellChromeTranslations } from '@/frontend/modules/shellChrome/shellChrome.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter(language: Language) {
  return new ShellChromePresenter(new DictionaryTranslator(language, [shellChromeTranslations]));
}

describe('ShellChromePresenter', () => {
  it('marks English active and labels the header buttons in english', () => {
    const viewModel = presenter('en').present('normal');

    expect(viewModel.languageToggle).toEqual({
      label: 'Switch language (FR / EN)',
      pressed: 'false',
      frenchClassName: 'mono',
      englishClassName: 'mono is-active',
    });
    expect(viewModel.textSizeToggle).toEqual({
      size: 'normal',
      percent: 100,
      title: 'Text size: Normal (100%)',
    });
    expect(viewModel.headerLabels).toEqual({
      logs: 'Logs',
      costs: 'AI budget',
      settings: 'Settings',
      settingsButton: 'Settings',
    });
  });

  it('marks French active, scales the text and labels in french', () => {
    const viewModel = presenter('fr').present('xlarge');

    expect(viewModel.languageToggle.pressed).toBe('true');
    expect(viewModel.languageToggle.frenchClassName).toBe('mono is-active');
    expect(viewModel.textSizeToggle.title).toBe('Taille du texte : Très grand (130 %)');
    expect(viewModel.headerLabels.settingsButton).toBe('Paramètres');
    expect(viewModel.headerLabels.settings).toBe('Réglages');
  });
});
