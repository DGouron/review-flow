import type { GlobalReviewSettings } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { ProjectSettings } from '@/frontend/modules/settings/entities/projectSettings.js';
import type { SettingsFormProblem } from '@/frontend/modules/settings/entities/settingsForm.js';
import { DORMANT_THRESHOLD_OPTIONS } from '@/frontend/modules/settings/entities/slaPolicy.js';
import type { SlaPreviewPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/slaPreview.presenter.js';
import type {
  GlobalSettingsViewModel,
  NoticeDialogViewModel,
  OptionViewModel,
  ProjectDialogViewModel,
  ProjectPanelViewModel,
  SelectFieldViewModel,
  SettingsDialogViewModel,
  SlaPanelViewModel,
  TimeoutFieldViewModel,
} from '@/frontend/modules/settings/interface-adapters/viewModels/settingsDialog.viewModel.js';
import type { SlaPolicyPreview } from '@/frontend/modules/settings/usecases/previewSlaPolicy.usecase.js';
import {
  AI_PROVIDER_CATALOG,
  AI_PROVIDER_IDS,
  DEFAULT_AI_PROVIDER,
  providerDescriptor,
} from '@/frontend/shared/aiProviderCatalog.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import {
  MAX_REVIEW_SLA_HOURS,
  MAX_REVIEW_SLA_WARNING_PERCENT,
  MIN_REVIEW_SLA_HOURS,
  MIN_REVIEW_SLA_WARNING_PERCENT,
} from '@/frontend/shared/reviewSla/reviewSla.js';

export type SettingsDialogInput =
  | {
      readonly kind: 'project';
      readonly projectName: string;
      readonly settings: ProjectSettings;
      readonly global: GlobalReviewSettings;
      readonly preview: SlaPolicyPreview;
    }
  | {
      readonly kind: 'notice';
      readonly message: string;
      readonly isError: boolean;
      readonly global: GlobalReviewSettings;
    };

type OptionChoice = { readonly value: string; readonly label: string };

const LEGACY_DEFAULT_MODELS = ['haiku', 'sonnet', 'opus'];
const QUALITY_GRADES = ['A', 'B', 'C', 'D', 'E'];

function options(choices: readonly OptionChoice[], selected: string): OptionViewModel[] {
  return choices.map((choice) => ({ ...choice, selected: choice.value === selected }));
}

function plainOptions(values: readonly string[], selected: string): OptionViewModel[] {
  return options(
    values.map((value) => ({ value, label: value })),
    selected,
  );
}

/** Legacy `renderSettingsModalHtml` / `renderSettingsNoticeModalHtml` (SPEC-179) and their messages. */
export class SettingsDialogPresenter implements Presenter<
  SettingsDialogInput,
  SettingsDialogViewModel
> {
  constructor(
    private readonly translator: Translator,
    private readonly slaPreviewPresenter: SlaPreviewPresenter,
  ) {}

  present(input: SettingsDialogInput): SettingsDialogViewModel {
    return input.kind === 'project'
      ? this.presentProject(input.projectName, input.settings, input.global, input.preview)
      : this.presentNotice(input.message, input.isError, input.global);
  }

  /** The provider's models, the configured accepted model first (legacy `renderModelOptionsForProvider`). */
  modelOptions(provider: string, selectedModel: string | null): OptionViewModel[] {
    const descriptor = providerDescriptor(provider) ?? AI_PROVIDER_CATALOG[DEFAULT_AI_PROVIDER];
    const offered =
      selectedModel !== null &&
      !descriptor.models.includes(selectedModel) &&
      descriptor.acceptedModels.includes(selectedModel)
        ? [selectedModel, ...descriptor.models]
        : [...descriptor.models];
    const active =
      selectedModel !== null && offered.includes(selectedModel)
        ? selectedModel
        : descriptor.defaultModel;
    return plainOptions(offered, active);
  }

  /** The hidden legacy default model follows the chosen model family. */
  defaultModelOptions(model: string): OptionViewModel[] {
    const lowered = model.toLowerCase();
    const family = lowered.includes('opus')
      ? 'opus'
      : lowered.includes('haiku')
        ? 'haiku'
        : 'sonnet';
    return plainOptions(LEGACY_DEFAULT_MODELS, family);
  }

  noProjectMessage(): string {
    return this.translate('settings.project.none');
  }

  refusalMessage(error: string | null): string {
    return error ?? this.translate('settings.unreadableConfig');
  }

  /** Legacy `t('toast.error')`: the key has no text anywhere, so the toast shows the key itself. */
  openFailedMessage(): string {
    return this.translate('toast.error');
  }

  saveProblemMessage(problem: SettingsFormProblem): string {
    return this.translate(`settings.problem.${problem}`);
  }

  saveRefusalMessage(error: string | null): string {
    return error ?? this.translate('settings.saveFailed');
  }

  private translate(key: string, parameters = {}): string {
    return this.translator.translate(key, parameters);
  }

  private presentProject(
    projectName: string,
    settings: ProjectSettings,
    global: GlobalReviewSettings,
    preview: SlaPolicyPreview,
  ): ProjectDialogViewModel {
    const tab = (key: string, labelKey: string, active: boolean) => ({
      key,
      label: this.translate(labelKey),
      className: active ? 'settings-modal__tab is-active' : 'settings-modal__tab',
      selected: active ? 'true' : 'false',
      panelHidden: !active,
    });
    return {
      kind: 'project',
      title: this.translate('settings.title'),
      projectName: projectName.length > 0 ? projectName : '—',
      closeLabel: this.translate('settings.cancel'),
      saveLabel: this.translate('settings.save'),
      tabs: [tab('sla', 'settings.tabSla', true), tab('project', 'settings.tabProject', false)],
      sla: this.slaPanel(settings, preview),
      project: this.projectPanel(settings, global),
    };
  }

  private slaPanel(settings: ProjectSettings, preview: SlaPolicyPreview): SlaPanelViewModel {
    return {
      targetLabel: this.translate('settings.reviewSlaHours'),
      targetHint: this.translate('settings.reviewSlaHoursHint'),
      hours: settings.reviewSlaHours,
      minHours: String(MIN_REVIEW_SLA_HOURS),
      maxHours: String(MAX_REVIEW_SLA_HOURS),
      warningLabel: this.translate('settings.reviewSlaWarningPercent'),
      warningHint: this.translate('settings.reviewSlaWarningPercentHint'),
      warningPercent: settings.reviewSlaWarningPercent,
      minPercent: String(MIN_REVIEW_SLA_WARNING_PERCENT),
      maxPercent: String(MAX_REVIEW_SLA_WARNING_PERCENT),
      dormantPolicyTitle: this.translate('settings.dormantPolicy'),
      dormantThreshold: {
        label: this.translate('settings.dormantThresholdDays'),
        hint: this.translate('settings.dormantThresholdDaysHint'),
        options: options(
          DORMANT_THRESHOLD_OPTIONS.map((days) => ({
            value: days,
            label: this.translate('settings.dormantThresholdDaysOption', { days }),
          })),
          settings.dormantThresholdDays,
        ),
      },
      impactTitle: this.translate('settings.slaImpact'),
      preview: this.slaPreviewPresenter.present(preview),
    };
  }

  private projectPanel(
    settings: ProjectSettings,
    global: GlobalReviewSettings,
  ): ProjectPanelViewModel {
    return {
      ...this.engineFields(settings),
      ...this.workflowFields(settings, global),
      advancedTitle: this.translate('settings.advanced'),
      qualityThreshold: this.select(
        'settings.qualityThreshold',
        options(
          [
            { value: '', label: this.translate('settings.qualityThresholdNone') },
            ...QUALITY_GRADES.map((grade) => ({ value: grade, label: grade })),
          ],
          settings.qualityThreshold,
        ),
        'settings.qualityThresholdHint',
      ),
      externalLink: this.text('settings.externalLink', settings.externalLink),
      externalLinkPlaceholder: this.translate('settings.externalLinkPlaceholder'),
      reviewTimeout: this.timeout(global),
      interfaceLanguage: this.interfaceLanguage(),
    };
  }

  private engineFields(settings: ProjectSettings) {
    return {
      provider: this.select(
        'settings.aiProvider',
        options(
          AI_PROVIDER_IDS.map((id) => ({ value: id, label: AI_PROVIDER_CATALOG[id].displayName })),
          settings.provider,
        ),
      ),
      model: this.select('settings.aiModel', this.modelOptions(settings.provider, settings.model)),
      reviewMode: this.select(
        'settings.reviewMode',
        options(
          [
            { value: 'single', label: this.translate('settings.reviewModeSingle') },
            { value: 'orchestrated', label: this.translate('settings.reviewModeOrchestrated') },
          ],
          settings.reviewMode,
        ),
        'settings.reviewModeHint',
      ),
    };
  }

  private workflowFields(settings: ProjectSettings, global: GlobalReviewSettings) {
    return {
      reviewLanguage: this.select(
        'settings.claudePromptsLanguage',
        options(
          [
            { value: 'fr', label: this.translate('settings.languageFrench') },
            { value: 'en', label: this.translate('settings.languageEnglish') },
          ],
          settings.language,
        ),
      ),
      triggerMode: this.triggerMode(global),
      maxConcurrentReviews: this.text(
        'settings.maxConcurrentReviews',
        settings.maxConcurrentReviews,
        'settings.maxConcurrentReviewsHint',
      ),
      maxDiffLines: this.text(
        'settings.maxDiffLines',
        settings.maxDiffLines,
        'settings.maxDiffLinesHint',
      ),
      maxDiffLinesPlaceholder: this.translate('settings.maxDiffLinesPlaceholder'),
      reviewSkill: this.text('settings.reviewSkill', settings.reviewSkill),
      reviewFollowupSkill: this.text('settings.reviewFollowupSkill', settings.reviewFollowupSkill),
      defaultModel: this.select(
        'settings.defaultModel',
        plainOptions(LEGACY_DEFAULT_MODELS, settings.defaultModel),
      ),
    };
  }

  private presentNotice(
    message: string,
    isError: boolean,
    global: GlobalReviewSettings,
  ): NoticeDialogViewModel {
    return {
      kind: 'notice',
      title: this.translate('settings.title'),
      closeLabel: this.translate('settings.cancel'),
      message,
      noticeClassName: isError ? 'settings-modal__notice is-error' : 'settings-modal__notice',
      global: this.globalSettings(global),
    };
  }

  private globalSettings(global: GlobalReviewSettings): GlobalSettingsViewModel {
    return {
      title: this.translate('settings.global.title'),
      model: this.select(
        'settings.global.model',
        options(
          [
            { value: 'opus', label: this.translate('settings.modelOpus') },
            { value: 'sonnet', label: this.translate('settings.modelSonnet') },
          ],
          global.model,
        ),
      ),
      triggerMode: this.triggerMode(global),
      reviewTimeout: this.timeout(global),
      interfaceLanguage: this.interfaceLanguage(),
    };
  }

  private triggerMode(global: GlobalReviewSettings): SelectFieldViewModel {
    return this.select(
      'settings.global.trigger',
      options(
        [
          { value: 'semi-auto', label: this.translate('settings.triggerSemiAuto') },
          { value: 'full-auto', label: this.translate('settings.triggerFullAuto') },
        ],
        global.triggerMode,
      ),
    );
  }

  private timeout(global: GlobalReviewSettings): TimeoutFieldViewModel {
    return {
      label: this.translate('settings.global.timeout'),
      minutes: String(global.reviewTimeout.minutes),
      min: String(global.reviewTimeout.min),
      max: String(global.reviewTimeout.max),
    };
  }

  private interfaceLanguage(): SelectFieldViewModel {
    return this.select(
      'settings.uiLanguage',
      options(
        [
          { value: 'en', label: this.translate('settings.languageEnglish') },
          { value: 'fr', label: this.translate('settings.languageFrench') },
        ],
        this.translator.language(),
      ),
    );
  }

  private select(
    labelKey: string,
    choices: readonly OptionViewModel[],
    hintKey: string | null = null,
  ): SelectFieldViewModel {
    return {
      label: this.translate(labelKey),
      hint: hintKey === null ? null : this.translate(hintKey),
      options: choices,
    };
  }

  private text(labelKey: string, value: string, hintKey: string | null = null) {
    return {
      label: this.translate(labelKey),
      hint: hintKey === null ? null : this.translate(hintKey),
      value,
    };
  }
}
