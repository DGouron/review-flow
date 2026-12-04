import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';

export const SHELL_VIEWS = ['queue', 'tribunal', 'team', 'worktrees', 'monitoring'] as const;

export type ShellViewName = (typeof SHELL_VIEWS)[number];

export function parseShellView(value: string | null | undefined): ShellViewName | null {
  return SHELL_VIEWS.find((view) => view === value) ?? null;
}

/** Shell port: the active view. `show` persists it and hides the other views. */
export interface NavigationPort extends ReadableValue<ShellViewName> {
  show(view: ShellViewName): void;
}

export type NavigationBadges = {
  readonly queue: number;
  readonly team: number;
  readonly worktrees: number;
  readonly tribunalLive: boolean;
};

/** Shell port: the view lots publish their counts; the shell renders the nav badges. */
export interface NavigationBadgesPort extends ReadableValue<NavigationBadges> {
  publish(update: Partial<NavigationBadges>): void;
}
