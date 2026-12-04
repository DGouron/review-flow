import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';

export type LanguageToggleViewModel = {
  readonly label: string;
  readonly pressed: 'true' | 'false';
  readonly frenchClassName: string;
  readonly englishClassName: string;
};

export type TextSizeToggleViewModel = {
  readonly size: TextSize;
  readonly percent: number;
  readonly title: string;
};

export type HeaderLabelsViewModel = {
  readonly logs: string;
  readonly costs: string;
  readonly settings: string;
  readonly settingsButton: string;
};

export type ShellChromeViewModel = {
  readonly languageToggle: LanguageToggleViewModel;
  readonly textSizeToggle: TextSizeToggleViewModel;
  readonly headerLabels: HeaderLabelsViewModel;
};
