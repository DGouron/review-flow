import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';

export interface ActiveViewGateway {
  /** The remembered view, `queue` when none or unknown. */
  read(): ShellViewName;
  write(view: ShellViewName): void;
}
