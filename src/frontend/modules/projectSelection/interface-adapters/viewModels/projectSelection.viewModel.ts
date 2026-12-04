export type ProjectTabViewModel = {
  readonly id: string;
  readonly label: string;
  readonly className: string;
  readonly enabled: 'true' | 'false';
  readonly ariaSelected: 'true' | 'false';
  readonly sla: {
    readonly activeCount: number;
    readonly breachCount: number;
    readonly breachClassName: string;
  } | null;
};

export type ProjectSwitcherViewModel = {
  readonly label: string;
  readonly switchLabel: string;
  readonly manageLabel: string;
  readonly setupLabel: string;
  readonly setupHidden: boolean;
  readonly tabs: readonly ProjectTabViewModel[];
};

export type ConfigStatusViewModel = {
  readonly className: string;
  readonly text: string;
  readonly withErrorIcon: boolean;
};

export type ConfigInfoViewModel = {
  readonly platformLabel: string;
  readonly engineCaption: string;
  readonly engineLabel: string;
  readonly skills: string;
};

export type ProjectFooterViewModel = {
  readonly status: ConfigStatusViewModel;
  /** `null` hides the config info. */
  readonly info: ConfigInfoViewModel | null;
  /** `null` leaves the header SLA badge as it is. */
  readonly slaLabel: string | null;
};
