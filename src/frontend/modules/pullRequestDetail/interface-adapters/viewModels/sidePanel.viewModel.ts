export type PanelTabViewModel = {
  readonly tab: 'pr' | 'ember';
  readonly label: string;
  readonly isActive: boolean;
  readonly isDisabled: boolean;
};

/** The drawer frame: open state, labels, tabs and which section shows (legacy `renderSidePanel`). */
export type SidePanelViewModel = {
  readonly isOpen: boolean;
  readonly panelLabel: string;
  readonly stepPreviousLabel: string;
  readonly stepNextLabel: string;
  readonly tabs: readonly PanelTabViewModel[];
  readonly showsPullRequest: boolean;
};
