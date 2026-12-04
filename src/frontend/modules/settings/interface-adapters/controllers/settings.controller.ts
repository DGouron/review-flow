import type { GlobalReviewSettingsStore } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { ProjectSettings } from '@/frontend/modules/settings/entities/projectSettings.js';
import type { EditableField } from '@/frontend/modules/settings/entities/settingsForm.js';
import { EDITABLE_FIELDS } from '@/frontend/modules/settings/entities/settingsForm.js';
import type { SettingsDialogPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/settingsDialog.presenter.js';
import type { SlaPreviewPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/slaPreview.presenter.js';
import type { SettingsDialogViewModel } from '@/frontend/modules/settings/interface-adapters/viewModels/settingsDialog.viewModel.js';
import {
  optionsView,
  settingsDialogView,
} from '@/frontend/modules/settings/interface-adapters/views/settingsDialog.view.js';
import type { ChangeGlobalReviewSettingUseCase } from '@/frontend/modules/settings/usecases/changeGlobalReviewSetting.usecase.js';
import type { ChangeInterfaceLanguageUseCase } from '@/frontend/modules/settings/usecases/changeInterfaceLanguage.usecase.js';
import type { LoadGlobalReviewSettingsUseCase } from '@/frontend/modules/settings/usecases/loadGlobalReviewSettings.usecase.js';
import type { OpenSettingsUseCase } from '@/frontend/modules/settings/usecases/openSettings.usecase.js';
import type { PreviewSlaPolicyUseCase } from '@/frontend/modules/settings/usecases/previewSlaPolicy.usecase.js';
import type { ReloadRepositoriesUseCase } from '@/frontend/modules/settings/usecases/reloadRepositories.usecase.js';
import type { SaveSettingsUseCase } from '@/frontend/modules/settings/usecases/saveSettings.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { ActionRoot, DelegatedEvent, ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { ElementLookup, FieldLookup } from '@/frontend/shared/shell/elementLookup.js';
import type {
  ProjectSelectionPort,
  RepositoriesPort,
} from '@/frontend/shared/shell/projectSelection.js';
import { targetMatchesWithin } from '@/frontend/shared/shell/shellElement.js';

const DISMISS_CONTROLS = '[data-action="close-settings"], .settings-modal__cancel';

/** `#settings-modal`, a native `<dialog>`. */
export interface SettingsDialogElement extends ViewRoot {
  readonly open: boolean;
  showModal(): void;
  close(): void;
}

export type SettingsRegions = {
  /** The page: `data-action="open-settings"` from any view. */
  readonly page: ActionRoot;
  /** `#open-settings-modal-btn`. */
  readonly openButton: ActionRoot;
  readonly dialog: SettingsDialogElement;
  /** Elements and fields inside the dialog, updated in place so the reader's edits survive. */
  readonly elements: ElementLookup;
  readonly fields: FieldLookup;
};

export type SettingsControllerDependencies = {
  openSettings: OpenSettingsUseCase;
  saveSettings: SaveSettingsUseCase;
  reloadRepositories: ReloadRepositoriesUseCase;
  previewSlaPolicy: PreviewSlaPolicyUseCase;
  loadGlobalReviewSettings: LoadGlobalReviewSettingsUseCase;
  changeGlobalReviewSetting: ChangeGlobalReviewSettingUseCase;
  changeInterfaceLanguage: ChangeInterfaceLanguageUseCase;
  dialogPresenter: SettingsDialogPresenter;
  slaPreviewPresenter: SlaPreviewPresenter;
  globalSettings: GlobalReviewSettingsStore;
  projectSelection: ProjectSelectionPort;
  repositories: RepositoriesPort;
  notifier: Notifier;
};

function valueOf(event: DelegatedEvent): string {
  const target = event.target;
  if (typeof target !== 'object' || target === null || !('value' in target)) return '';
  return typeof target.value === 'string' ? target.value : '';
}

/** Legacy `openSettingsModal`, `bindSettingsModalForm`, `bindSlaPreview`, `bindGlobalSettingsControls`. */
export class SettingsController {
  private regions: SettingsRegions | null = null;
  private editedProjectPath: string | null = null;

  constructor(private readonly dependencies: SettingsControllerDependencies) {}

  mount(regions: SettingsRegions): () => void {
    this.regions = regions;
    const open = (): void => void this.open();
    const dismiss = (event: DelegatedEvent): void => this.dismiss(event);
    regions.openButton.addEventListener('click', open);
    regions.dialog.addEventListener('click', dismiss);
    const stops = [
      () => regions.openButton.removeEventListener('click', open),
      () => regions.dialog.removeEventListener('click', dismiss),
      delegateActions(regions.page, 'click', { 'open-settings': open }),
      delegateActions(regions.dialog, 'click', {
        'switch-settings-tab': (element) => this.switchTab(element.dataset.settingsTab ?? ''),
        'choose-sla-preset': (element) => this.choosePreset(element.dataset.slaPreset ?? '24'),
      }),
      delegateActions(regions.dialog, 'input', { 'preview-sla': () => this.refreshSlaPreview() }),
      delegateActions(regions.dialog, 'change', this.changeHandlers()),
      delegateActions(regions.dialog, 'submit', {
        'save-settings': (_element, event) => {
          event.preventDefault();
          void this.save();
        },
      }),
    ];
    void this.dependencies.loadGlobalReviewSettings.execute();
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  private changeHandlers() {
    const change = this.dependencies.changeGlobalReviewSetting;
    return {
      'preview-sla': () => this.refreshSlaPreview(),
      'choose-provider': (_element: unknown, event: DelegatedEvent) =>
        this.fill(
          'select[name="model"]',
          this.dependencies.dialogPresenter.modelOptions(valueOf(event), null),
        ),
      'choose-model': (_element: unknown, event: DelegatedEvent) =>
        this.fill(
          'select[name="defaultModel"]',
          this.dependencies.dialogPresenter.defaultModelOptions(valueOf(event)),
        ),
      'change-review-model': (_element: unknown, event: DelegatedEvent) =>
        void change.execute({ setting: 'model', value: valueOf(event) }),
      'change-trigger-mode': (_element: unknown, event: DelegatedEvent) =>
        void change.execute({ setting: 'triggerMode', value: valueOf(event) }),
      'change-review-timeout': (_element: unknown, event: DelegatedEvent) =>
        void this.changeReviewTimeout(valueOf(event)),
      'change-interface-language': (_element: unknown, event: DelegatedEvent) =>
        void this.dependencies.changeInterfaceLanguage.execute(valueOf(event)),
    };
  }

  private async open(): Promise<void> {
    const { dialogPresenter, globalSettings } = this.dependencies;
    const opening = await this.dependencies.openSettings.execute({
      selection: this.dependencies.projectSelection.current(),
      repositories: this.dependencies.repositories.current(),
    });
    const global = globalSettings.current();
    if (opening.kind === 'unreachable') {
      this.dependencies.notifier.notify(dialogPresenter.openFailedMessage(), 'error');
      return;
    }
    if (opening.kind !== 'editable') {
      const isError = opening.kind === 'refused';
      const message = isError
        ? dialogPresenter.refusalMessage(opening.error)
        : dialogPresenter.noProjectMessage();
      this.show(dialogPresenter.present({ kind: 'notice', message, isError, global }));
      return;
    }
    this.editedProjectPath = opening.projectPath;
    this.show(
      dialogPresenter.present({
        kind: 'project',
        projectName: opening.projectName,
        settings: opening.settings,
        global,
        preview: this.preview(opening.settings),
      }),
    );
  }

  private preview(settings: ProjectSettings) {
    return this.dependencies.previewSlaPolicy.execute({
      targetHours: settings.reviewSlaHours,
      warningPercent: settings.reviewSlaWarningPercent,
      dormantThresholdDays: settings.dormantThresholdDays,
    });
  }

  private show(viewModel: SettingsDialogViewModel): void {
    const dialog = this.regions?.dialog;
    if (!dialog) return;
    dialog.innerHTML = settingsDialogView(viewModel).toString();
    if (!dialog.open) dialog.showModal();
  }

  private dismiss(event: DelegatedEvent): void {
    const dialog = this.regions?.dialog;
    if (!dialog) return;
    if (event.target !== dialog && targetMatchesWithin(event.target, DISMISS_CONTROLS) !== true) {
      return;
    }
    event.preventDefault();
    if (dialog.open) dialog.close();
  }

  private switchTab(target: string): void {
    for (const tab of this.regions?.elements('[data-settings-tab]') ?? []) {
      const active = tab.dataset.settingsTab === target;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    for (const panel of this.regions?.elements('[data-settings-panel]') ?? []) {
      panel.hidden = panel.dataset.settingsPanel !== target;
    }
  }

  private choosePreset(hours: string): void {
    for (const field of this.regions?.fields('input[name="reviewSlaHours"]') ?? []) {
      field.value = hours;
    }
    this.refreshSlaPreview();
  }

  private firstValue(selector: string): string | null {
    return this.regions?.fields(selector)[0]?.value ?? null;
  }

  private refreshSlaPreview(): void {
    const regions = this.regions;
    const targetHours = this.firstValue('input[name="reviewSlaHours"]');
    const warningPercent = this.firstValue('input[name="reviewSlaWarningPercent"]');
    if (!regions || targetHours === null || warningPercent === null) return;
    const preview = this.dependencies.slaPreviewPresenter.present(
      this.dependencies.previewSlaPolicy.execute({
        targetHours,
        warningPercent,
        dormantThresholdDays: this.firstValue('select[name="dormantThresholdDays"]') ?? '',
      }),
    );
    for (const preset of regions.elements('[data-sla-preset]')) {
      const presented = preview.presets.find((item) => item.hours === preset.dataset.slaPreset);
      if (presented) preset.className = presented.className;
    }
    for (const output of regions.elements('[data-sla-warning-output]')) {
      output.textContent = preview.warningOutput;
    }
    if (preview.impact === null) return;
    for (const impact of regions.elements('[data-sla-impact]')) {
      impact.textContent = preview.impact.label;
      impact.className = preview.impact.className;
    }
  }

  private fill(selector: string, options: Parameters<typeof optionsView>[0]): void {
    for (const select of this.regions?.elements(selector) ?? []) {
      select.innerHTML = optionsView(options).toString();
    }
  }

  private async changeReviewTimeout(value: string): Promise<void> {
    const shownMinutes = await this.dependencies.changeGlobalReviewSetting.execute({
      setting: 'reviewTimeout',
      value,
    });
    if (shownMinutes === null) return;
    for (const field of this.regions?.fields('#review-timeout-input') ?? []) {
      field.value = String(shownMinutes);
    }
  }

  private formValues(): Partial<Record<EditableField, string>> {
    const values: Partial<Record<EditableField, string>> = {};
    for (const field of EDITABLE_FIELDS) {
      const value = this.firstValue(`form.settings-modal__form [name="${field}"]`);
      if (value !== null) values[field] = value;
    }
    return values;
  }

  private showError(message: string): void {
    for (const error of this.regions?.elements('.settings-modal__error') ?? []) {
      error.textContent = message;
    }
  }

  private async save(): Promise<void> {
    const projectPath = this.editedProjectPath;
    if (projectPath === null) return;
    this.showError('');
    const { dialogPresenter } = this.dependencies;
    const save = await this.dependencies.saveSettings.execute({
      projectPath,
      values: this.formValues(),
    });
    if (save.kind === 'invalid')
      return this.showError(dialogPresenter.saveProblemMessage(save.problem));
    if (save.kind === 'refused')
      return this.showError(dialogPresenter.saveRefusalMessage(save.error));
    if (save.kind === 'unreachable')
      return this.showError(dialogPresenter.saveRefusalMessage(null));
    if (save.rawConfig !== null)
      this.dependencies.projectSelection.applySavedConfig(save.rawConfig);
    const dialog = this.regions?.dialog;
    if (dialog?.open) dialog.close();
    this.dependencies.repositories.replace(await this.dependencies.reloadRepositories.execute());
  }
}
