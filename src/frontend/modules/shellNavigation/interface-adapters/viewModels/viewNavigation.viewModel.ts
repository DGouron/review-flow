import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';

export type ViewNavigationButtonViewModel = {
  readonly view: ShellViewName;
  readonly label: string;
  readonly className: string;
  readonly ariaCurrent: 'page' | 'false';
  readonly count: number | null;
  readonly isLive: boolean;
};

export type ViewNavigationViewModel = {
  readonly ariaLabel: string;
  readonly buttons: readonly ViewNavigationButtonViewModel[];
  readonly projectCount: string;
  readonly projectCountHidden: boolean;
};
