import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';

export type PopoverName = 'health' | 'projects' | 'capacity';

export type PopoverState = Readonly<Record<PopoverName, boolean>>;

const ALL_CLOSED: PopoverState = { health: false, projects: false, capacity: false };

/**
 * The three header popovers, with the legacy exclusivity: the health popover and the project
 * switcher close each other; the capacity popover closes both (the reverse is not true).
 */
export class ShellPopovers extends ObservableValue<PopoverState> {
  constructor() {
    super(ALL_CLOSED);
  }

  isOpen(name: PopoverName): boolean {
    return this.current()[name];
  }

  anyOpen(): boolean {
    const state = this.current();
    return state.health || state.projects || state.capacity;
  }

  toggle(name: PopoverName): void {
    const state = this.current();
    if (name === 'health') this.set({ ...state, health: !state.health, projects: false });
    if (name === 'projects') this.set({ ...state, projects: !state.projects, health: false });
    if (name === 'capacity')
      this.set({ health: false, projects: false, capacity: !state.capacity });
  }

  close(name: PopoverName): void {
    this.set({ ...this.current(), [name]: false });
  }

  closeAll(): void {
    this.set(ALL_CLOSED);
  }
}
