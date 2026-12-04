import type {
  LanguageSettingGateway,
  ShellPreferencesGateway,
} from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import { CycleTextSizeUseCase } from '@/frontend/modules/shellChrome/usecases/cycleTextSize.usecase.js';
import { ResolveStartupLanguageUseCase } from '@/frontend/modules/shellChrome/usecases/resolveStartupLanguage.usecase.js';
import { ToggleLanguageUseCase } from '@/frontend/modules/shellChrome/usecases/toggleLanguage.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';

class InMemoryShellPreferencesGateway implements ShellPreferencesGateway {
  language: Language | null = null;
  textSize: TextSize = 'normal';

  readLanguage(): Language | null {
    return this.language;
  }

  writeLanguage(language: Language): void {
    this.language = language;
  }

  readTextSize(): TextSize {
    return this.textSize;
  }

  writeTextSize(size: TextSize): void {
    this.textSize = size;
  }
}

class StubLanguageSettingGateway implements LanguageSettingGateway {
  serverLanguage: Language | null | Error = null;
  saved: Language[] = [];
  saveFailure: Error | null = null;

  async fetchServerLanguage(): Promise<Language | null> {
    if (this.serverLanguage instanceof Error) throw this.serverLanguage;
    return this.serverLanguage;
  }

  async saveServerLanguage(language: Language): Promise<void> {
    this.saved.push(language);
    if (this.saveFailure) throw this.saveFailure;
  }
}

describe('ResolveStartupLanguageUseCase', () => {
  it('lets the server language win and stores it', async () => {
    const preferences = new InMemoryShellPreferencesGateway();
    preferences.language = 'en';
    const languageSetting = new StubLanguageSettingGateway();
    languageSetting.serverLanguage = 'fr';

    const language = await new ResolveStartupLanguageUseCase(
      languageSetting,
      preferences,
    ).execute();

    expect(language).toBe('fr');
    expect(preferences.language).toBe('fr');
  });

  it('keeps the stored language when the server has none, and applies nothing when it is unreachable', async () => {
    const preferences = new InMemoryShellPreferencesGateway();
    preferences.language = 'fr';
    const languageSetting = new StubLanguageSettingGateway();
    const useCase = new ResolveStartupLanguageUseCase(languageSetting, preferences);

    const withoutServerLanguage = await useCase.execute();
    languageSetting.serverLanguage = new TypeError('Failed to fetch');
    const unreachable = await useCase.execute();

    expect(withoutServerLanguage).toBe('fr');
    expect(unreachable).toBeNull();
  });
});

describe('ToggleLanguageUseCase', () => {
  it('switches FR and EN, stores the choice and saves it on the server', async () => {
    const preferences = new InMemoryShellPreferencesGateway();
    const languageSetting = new StubLanguageSettingGateway();
    const useCase = new ToggleLanguageUseCase(preferences, languageSetting);

    const french = useCase.execute('en');
    const english = useCase.execute('fr');
    await flushPendingWork();

    expect([french, english]).toEqual(['fr', 'en']);
    expect(preferences.language).toBe('en');
    expect(languageSetting.saved).toEqual(['fr', 'en']);
  });

  it('ignores a failed server save', async () => {
    const languageSetting = new StubLanguageSettingGateway();
    languageSetting.saveFailure = new TypeError('Failed to fetch');

    const language = new ToggleLanguageUseCase(
      new InMemoryShellPreferencesGateway(),
      languageSetting,
    ).execute('en');
    await flushPendingWork();

    expect(language).toBe('fr');
  });
});

describe('CycleTextSizeUseCase', () => {
  it('cycles normal, large, extra large, then normal again, and stores it', () => {
    const preferences = new InMemoryShellPreferencesGateway();
    const useCase = new CycleTextSizeUseCase(preferences);

    expect([useCase.execute(), useCase.execute(), useCase.execute()]).toEqual([
      'large',
      'xlarge',
      'normal',
    ]);
    expect(preferences.textSize).toBe('normal');
  });
});
