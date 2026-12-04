import type { GlobalReviewSettings } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { DEFAULT_GLOBAL_REVIEW_SETTINGS } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { SettingsController } from '@/frontend/modules/settings/interface-adapters/controllers/settings.controller.js';
import { SettingsDialogPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/settingsDialog.presenter.js';
import { SlaPreviewPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/slaPreview.presenter.js';
import { settingsTranslations } from '@/frontend/modules/settings/settings.translations.js';
import { ChangeGlobalReviewSettingUseCase } from '@/frontend/modules/settings/usecases/changeGlobalReviewSetting.usecase.js';
import { ChangeInterfaceLanguageUseCase } from '@/frontend/modules/settings/usecases/changeInterfaceLanguage.usecase.js';
import { LoadGlobalReviewSettingsUseCase } from '@/frontend/modules/settings/usecases/loadGlobalReviewSettings.usecase.js';
import { OpenSettingsUseCase } from '@/frontend/modules/settings/usecases/openSettings.usecase.js';
import { PreviewSlaPolicyUseCase } from '@/frontend/modules/settings/usecases/previewSlaPolicy.usecase.js';
import { ReloadRepositoriesUseCase } from '@/frontend/modules/settings/usecases/reloadRepositories.usecase.js';
import { SaveSettingsUseCase } from '@/frontend/modules/settings/usecases/saveSettings.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectSelection,
  ProjectSelectionPort,
  RepositoriesPort,
  Repository,
} from '@/frontend/shared/shell/projectSelection.js';
import { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeSettingsDialog } from '@/tests/helpers/frontend/settingsOverviewPage.js';
import {
  eventInsideAction,
  FakeFormField,
  FakeRegionLookups,
  fieldEvent,
} from '@/tests/stubs/frontend/fakeRegionLookups.stub.js';
import { FakeShellElement, nodeWithin } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import {
  StubGlobalReviewSettingsGateway,
  StubProjectSettingsGateway,
  StubRepositoryListGateway,
} from '@/tests/stubs/frontend/settings.stub.js';
import { RecordingNotifier } from '@/tests/stubs/frontend/shellPorts.stub.js';

class RecordingProjectSelection
  extends ObservableValue<ProjectSelection>
  implements ProjectSelectionPort
{
  savedConfigs: Array<Readonly<Record<string, unknown>>> = [];

  selectProject(): void {}

  selectOverview(): void {}

  applySavedConfig(rawConfig: Readonly<Record<string, unknown>>): void {
    this.savedConfigs.push(rawConfig);
  }
}

class InMemoryRepositories
  extends ObservableValue<readonly Repository[]>
  implements RepositoriesPort
{
  replace(repositories: readonly Repository[]): void {
    this.set(repositories);
  }
}

function element(className: string, dataset: Record<string, string> = {}): FakeShellElement {
  const created = new FakeShellElement(className);
  Object.assign(created.dataset, dataset);
  return created;
}

function mountedSettings() {
  const translator = new DictionaryTranslator('en', [settingsTranslations]);
  const projectGateway = new StubProjectSettingsGateway();
  const globalGateway = new StubGlobalReviewSettingsGateway();
  const globalSettings = new ObservableValue<GlobalReviewSettings>(DEFAULT_GLOBAL_REVIEW_SETTINGS);
  const loadGlobal = new LoadGlobalReviewSettingsUseCase(globalGateway, globalSettings);
  const slaPreviewPresenter = new SlaPreviewPresenter(translator);
  const projectSelection = new RecordingProjectSelection({
    kind: 'project',
    path: '/repos/api',
    status: 'failed',
  });
  const repositories = new InMemoryRepositories([]);
  const notifier = new RecordingNotifier();
  const dialog = new FakeSettingsDialog();
  const openButton = new FakeShellElement();
  const page = new FakeShellElement();
  const parts = {
    tabs: [
      element('settings-modal__tab', { settingsTab: 'sla' }),
      element('', { settingsTab: 'project' }),
    ],
    panels: [element('', { settingsPanel: 'sla' }), element('', { settingsPanel: 'project' })],
    modelSelect: element(''),
    defaultModelSelect: element(''),
    error: element('settings-modal__error'),
    timeoutField: new FakeFormField('30'),
    hoursField: new FakeFormField('24'),
    warningField: new FakeFormField('50'),
    warningOutput: element(''),
  };
  const lookups = new FakeRegionLookups()
    .placeElements('[data-settings-tab]', ...parts.tabs)
    .placeElements('[data-settings-panel]', ...parts.panels)
    .placeElements('select[name="model"]', parts.modelSelect)
    .placeElements('select[name="defaultModel"]', parts.defaultModelSelect)
    .placeElements('.settings-modal__error', parts.error)
    .placeElements('[data-sla-warning-output]', parts.warningOutput)
    .placeFields('#review-timeout-input', parts.timeoutField);
  const unmount = new SettingsController({
    openSettings: new OpenSettingsUseCase(projectGateway),
    saveSettings: new SaveSettingsUseCase(projectGateway),
    reloadRepositories: new ReloadRepositoriesUseCase(new StubRepositoryListGateway()),
    previewSlaPolicy: new PreviewSlaPolicyUseCase(new SlaImpactPreview()),
    loadGlobalReviewSettings: loadGlobal,
    changeGlobalReviewSetting: new ChangeGlobalReviewSettingUseCase(
      globalGateway,
      globalSettings,
      loadGlobal,
    ),
    changeInterfaceLanguage: new ChangeInterfaceLanguageUseCase(
      globalGateway,
      new LanguageSwitch(translator),
    ),
    dialogPresenter: new SettingsDialogPresenter(translator, slaPreviewPresenter),
    slaPreviewPresenter,
    globalSettings,
    projectSelection,
    repositories,
    notifier,
  }).mount({ page, openButton, dialog, elements: lookups.elements, fields: lookups.fields });
  const submit = () =>
    dialog.dispatchEvent(eventInsideAction('submit', { action: 'save-settings' }));
  return {
    projectGateway,
    globalGateway,
    projectSelection,
    repositories,
    notifier,
    dialog,
    openButton,
    page,
    lookups,
    parts,
    unmount,
    submit,
  };
}

async function openedSettings() {
  const mounted = mountedSettings();
  mounted.openButton.dispatch('click', null);
  await flushPendingWork();
  return mounted;
}

describe('SettingsController', () => {
  it('switches tab in place', async () => {
    const { dialog, parts } = await openedSettings();

    dialog.clickAction('switch-settings-tab', { settingsTab: 'project' });

    expect(parts.tabs.map((tab) => tab.classList.contains('is-active'))).toEqual([false, true]);
    expect(parts.tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    expect(parts.panels.map((panel) => panel.hidden)).toEqual([true, false]);
  });

  it('lists the models of the chosen provider and keeps the legacy default model in step', async () => {
    const { dialog, parts } = await openedSettings();

    dialog.dispatchEvent(fieldEvent('change', 'choose-provider', 'openai'));
    dialog.dispatchEvent(fieldEvent('change', 'choose-model', 'claude-opus-4'));

    expect(parts.modelSelect.innerHTML).toContain('<option value="gpt-5" selected>gpt-5</option>');
    expect(parts.defaultModelSelect.innerHTML).toContain(
      '<option value="opus" selected>opus</option>',
    );
  });

  it('closes on the backdrop and on the cancel button, not on a click inside', async () => {
    const { dialog } = await openedSettings();

    dialog.dispatch('click', nodeWithin([]));
    const afterInsideClick = dialog.open;
    dialog.dispatch('click', dialog);
    const afterBackdrop = dialog.open;
    dialog.showModal();
    dialog.dispatch(
      'click',
      nodeWithin(['[data-action="close-settings"], .settings-modal__cancel']),
    );

    expect(afterInsideClick).toBe(true);
    expect(afterBackdrop).toBe(false);
    expect(dialog.open).toBe(false);
  });

  it('opens from any view and keeps an open dialog open', async () => {
    const { dialog, page } = await openedSettings();
    let showCount = 0;
    dialog.showModal = () => {
      showCount += 1;
    };

    page.clickAction('open-settings');
    await flushPendingWork();

    expect(showCount).toBe(0);
    expect(dialog.innerHTML).toContain('settings-modal__shell');
  });

  it('toasts when the config cannot be read', async () => {
    const { projectGateway, notifier, openButton, dialog } = mountedSettings();
    projectGateway.read = new Error('Failed to fetch');

    openButton.dispatch('click', null);
    await flushPendingWork();

    expect(notifier.notifications).toEqual([
      { message: 'toast.error', tone: 'error', options: {} },
    ]);
    expect(dialog.open).toBe(false);
  });

  it('puts the stored timeout back after a refused one', async () => {
    const { globalGateway, dialog, parts } = await openedSettings();
    globalGateway.savedMinutes = null;

    dialog.dispatchEvent(fieldEvent('change', 'change-review-timeout', '2'));
    await flushPendingWork();

    expect(parts.timeoutField.value).toBe('45');
  });

  it('posts the model of the global settings', async () => {
    const { globalGateway, dialog } = await openedSettings();

    dialog.dispatchEvent(fieldEvent('change', 'change-review-model', 'sonnet'));
    await flushPendingWork();

    expect(globalGateway.posted).toContain('model sonnet');
  });

  it('previews only once both SLA sliders are rendered', async () => {
    const { dialog, lookups, parts } = await openedSettings();

    dialog.dispatchEvent(fieldEvent('input', 'preview-sla', '24'));
    const beforeSliders = parts.warningOutput.textContent;
    lookups
      .placeFields('input[name="reviewSlaHours"]', parts.hoursField)
      .placeFields('input[name="reviewSlaWarningPercent"]', parts.warningField);
    dialog.dispatchEvent(fieldEvent('change', 'preview-sla', '30'));

    expect(beforeSliders).toBe('');
    expect(parts.warningOutput.textContent).toBe('50% (12h)');
  });

  it('shows a failed save and keeps the dialog open', async () => {
    const { projectGateway, dialog, parts, submit, lookups } = await openedSettings();
    lookups.placeFields(
      'form.settings-modal__form [name="maxConcurrentReviews"]',
      new FakeFormField('2'),
    );
    projectGateway.save = new Error('Failed to fetch');

    submit();
    await flushPendingWork();

    expect(parts.error.textContent).toBe('Échec de la sauvegarde');
    expect(dialog.open).toBe(true);
  });

  it('closes a save answered without config, handing nothing to the shell', async () => {
    const { projectGateway, projectSelection, dialog, submit, lookups } = await openedSettings();
    lookups.placeFields(
      'form.settings-modal__form [name="maxConcurrentReviews"]',
      new FakeFormField('2'),
    );
    projectGateway.save = { kind: 'saved', rawConfig: null };

    submit();
    await flushPendingWork();

    expect(projectSelection.savedConfigs).toEqual([]);
    expect(dialog.open).toBe(false);
  });

  it('saves nothing from the notice dialog', async () => {
    const { projectGateway, projectSelection, openButton, submit } = mountedSettings();
    projectSelection.set({ kind: 'overview' });
    openButton.dispatch('click', null);
    await flushPendingWork();

    submit();
    await flushPendingWork();

    expect(projectGateway.patches).toEqual([]);
  });

  it('stops listening once unmounted', async () => {
    const { openButton, dialog, unmount } = mountedSettings();
    await flushPendingWork();

    unmount();
    openButton.dispatch('click', null);
    await flushPendingWork();

    expect(dialog.open).toBe(false);
    expect(openButton.listenerCount('click')).toBe(0);
  });
});
