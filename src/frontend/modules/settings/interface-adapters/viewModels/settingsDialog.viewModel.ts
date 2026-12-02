export type OptionViewModel = {
  readonly value: string;
  readonly label: string;
  readonly selected: boolean;
};

export type SelectFieldViewModel = {
  readonly label: string;
  readonly hint: string | null;
  readonly options: readonly OptionViewModel[];
};

export type TextFieldViewModel = {
  readonly label: string;
  readonly hint: string | null;
  readonly value: string;
};

export type TimeoutFieldViewModel = {
  readonly label: string;
  readonly minutes: string;
  readonly min: string;
  readonly max: string;
};

export type SlaPresetViewModel = {
  readonly hours: string;
  readonly label: string;
  readonly className: string;
};

export type SlaImpactViewModel = {
  readonly label: string;
  readonly className: string;
};

/** The live parts of the SLA tab, patched in place while the reader drags the sliders. */
export type SlaPreviewViewModel = {
  readonly presets: readonly SlaPresetViewModel[];
  readonly warningOutput: string;
  readonly impact: SlaImpactViewModel | null;
};

export type SettingsTabViewModel = {
  readonly key: string;
  readonly label: string;
  readonly className: string;
  readonly selected: string;
  readonly panelHidden: boolean;
};

export type SlaPanelViewModel = {
  readonly targetLabel: string;
  readonly targetHint: string;
  readonly hours: string;
  readonly minHours: string;
  readonly maxHours: string;
  readonly warningLabel: string;
  readonly warningHint: string;
  readonly warningPercent: string;
  readonly minPercent: string;
  readonly maxPercent: string;
  readonly dormantPolicyTitle: string;
  readonly dormantThreshold: SelectFieldViewModel;
  readonly impactTitle: string;
  readonly preview: SlaPreviewViewModel;
};

export type ProjectPanelViewModel = {
  readonly provider: SelectFieldViewModel;
  readonly model: SelectFieldViewModel;
  readonly reviewMode: SelectFieldViewModel;
  readonly reviewLanguage: SelectFieldViewModel;
  readonly triggerMode: SelectFieldViewModel;
  readonly maxConcurrentReviews: TextFieldViewModel;
  readonly maxDiffLines: TextFieldViewModel;
  readonly maxDiffLinesPlaceholder: string;
  readonly reviewSkill: TextFieldViewModel;
  readonly reviewFollowupSkill: TextFieldViewModel;
  readonly defaultModel: SelectFieldViewModel;
  readonly advancedTitle: string;
  readonly qualityThreshold: SelectFieldViewModel;
  readonly externalLink: TextFieldViewModel;
  readonly externalLinkPlaceholder: string;
  readonly reviewTimeout: TimeoutFieldViewModel;
  readonly interfaceLanguage: SelectFieldViewModel;
};

export type ProjectDialogViewModel = {
  readonly kind: 'project';
  readonly title: string;
  readonly projectName: string;
  readonly closeLabel: string;
  readonly saveLabel: string;
  readonly tabs: readonly SettingsTabViewModel[];
  readonly sla: SlaPanelViewModel;
  readonly project: ProjectPanelViewModel;
};

export type GlobalSettingsViewModel = {
  readonly title: string;
  readonly model: SelectFieldViewModel;
  readonly triggerMode: SelectFieldViewModel;
  readonly reviewTimeout: TimeoutFieldViewModel;
  readonly interfaceLanguage: SelectFieldViewModel;
};

export type NoticeDialogViewModel = {
  readonly kind: 'notice';
  readonly title: string;
  readonly closeLabel: string;
  readonly message: string;
  readonly noticeClassName: string;
  readonly global: GlobalSettingsViewModel;
};

export type SettingsDialogViewModel = ProjectDialogViewModel | NoticeDialogViewModel;
