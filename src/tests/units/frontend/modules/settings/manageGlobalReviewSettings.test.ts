import type { GlobalReviewSettings } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { DEFAULT_GLOBAL_REVIEW_SETTINGS } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { ChangeGlobalReviewSettingUseCase } from '@/frontend/modules/settings/usecases/changeGlobalReviewSetting.usecase.js';
import { ChangeInterfaceLanguageUseCase } from '@/frontend/modules/settings/usecases/changeInterfaceLanguage.usecase.js';
import { LoadGlobalReviewSettingsUseCase } from '@/frontend/modules/settings/usecases/loadGlobalReviewSettings.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import { StubGlobalReviewSettingsGateway } from '@/tests/stubs/frontend/settings.stub.js';

function globalSettings() {
  const gateway = new StubGlobalReviewSettingsGateway();
  const settings = new ObservableValue<GlobalReviewSettings>(DEFAULT_GLOBAL_REVIEW_SETTINGS);
  const load = new LoadGlobalReviewSettingsUseCase(gateway, settings);
  const change = new ChangeGlobalReviewSettingUseCase(gateway, settings, load);
  return { gateway, settings, load, change };
}

describe('manage the global review settings', () => {
  it('loads the stored model, trigger mode and timeout, keeping known bounds', async () => {
    const { settings, load } = globalSettings();

    await load.execute();

    expect(settings.current()).toEqual({
      model: 'sonnet',
      triggerMode: 'semi-auto',
      reviewTimeout: { minutes: 45, min: 10, max: 480 },
    });
  });

  it('keeps the defaults the server cannot give', async () => {
    const { gateway, settings, load } = globalSettings();
    gateway.model = new Error('Failed to fetch');
    gateway.triggerMode = null;
    gateway.reviewTimeout = null;

    await load.execute();

    expect(settings.current()).toEqual(DEFAULT_GLOBAL_REVIEW_SETTINGS);
  });

  it('keeps a model or trigger mode once stored, not when refused', async () => {
    const { gateway, settings, change } = globalSettings();

    await change.execute({ setting: 'model', value: 'sonnet' });
    gateway.accepted = false;
    await change.execute({ setting: 'triggerMode', value: 'semi-auto' });

    expect(settings.current()).toMatchObject({ model: 'sonnet', triggerMode: 'full-auto' });
    expect(gateway.posted).toEqual(['model sonnet', 'triggerMode semi-auto']);
  });

  it('keeps a stored timeout without touching the field', async () => {
    const { gateway, settings, change } = globalSettings();

    const shown = await change.execute({ setting: 'reviewTimeout', value: '60' });

    expect(shown).toBeNull();
    expect(gateway.posted).toEqual(['reviewTimeout 60']);
    expect(settings.current().reviewTimeout.minutes).toBe(60);
  });

  it('puts the stored timeout back in the field after a refusal or a failure', async () => {
    const { gateway, change } = globalSettings();
    gateway.savedMinutes = null;
    const afterRefusal = await change.execute({ setting: 'reviewTimeout', value: '3' });
    gateway.savedMinutes = new Error('Failed to fetch');
    const afterFailure = await change.execute({ setting: 'reviewTimeout', value: '3' });
    gateway.reviewTimeout = new Error('Failed to fetch');
    const unknown = await change.execute({ setting: 'reviewTimeout', value: '3' });

    expect([afterRefusal, afterFailure, unknown]).toEqual([45, 45, null]);
  });

  it('ignores a failed model change', async () => {
    const { gateway, change, settings } = globalSettings();
    gateway.saveModel = async () => {
      throw new Error('Failed to fetch');
    };

    expect(await change.execute({ setting: 'model', value: 'sonnet' })).toBeNull();
    expect(settings.current().model).toBe('opus');
  });

  it('switches the page language at once and keeps it on the server, even when it fails', async () => {
    const gateway = new StubGlobalReviewSettingsGateway();
    gateway.languageSave = new Error('Failed to fetch');
    const language = new LanguageSwitch(new DictionaryTranslator('en', []));
    const changeLanguage = new ChangeInterfaceLanguageUseCase(gateway, language);

    await changeLanguage.execute('fr');
    await changeLanguage.execute('de');

    expect(language.current()).toBe('fr');
    expect(gateway.posted).toEqual(['language fr']);
  });
});
