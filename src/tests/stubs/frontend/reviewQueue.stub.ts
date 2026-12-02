import type { QueueFocus } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import type { DormantDialog } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueModals.controller.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { SparkEffects } from '@/frontend/shared/browser/sparkEffects.js';
import type { ViewTarget } from '@/frontend/shared/foundation/domSeam.js';
import type {
  NavigationBadges,
  NavigationBadgesPort,
  NavigationPort,
  ShellViewName,
} from '@/frontend/shared/shell/navigation.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectConfig,
  ProjectSelection,
  ProjectSelectionPort,
} from '@/frontend/shared/shell/projectSelection.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

/** `#review-queue`: its slots exist once the markup naming them was written. */
export class FakeQueueRoot extends FakeShellElement {
  private readonly slots = new Map<string, FakeViewRoot>();

  querySelector(selectors: string): ViewTarget | null {
    if (!selectors.startsWith('#') || !this.innerHTML.includes(`id="${selectors.slice(1)}"`)) {
      return null;
    }
    const slot = this.slots.get(selectors) ?? new FakeViewRoot();
    this.slots.set(selectors, slot);
    return slot;
  }

  slot(name: string): string {
    return this.slots.get(`#queue-${name}-slot`)?.innerHTML ?? '';
  }
}

export class FakeDormantDialog extends FakeViewRoot implements DormantDialog {
  open = false;

  showModal(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
  }
}

export class FakeQueueFocus implements QueueFocus {
  searchFocused = false;
  modalOpen = false;
  focusSearchCount = 0;
  leaveFieldCount = 0;

  isSearchFocused(): boolean {
    return this.searchFocused;
  }

  focusSearch(): void {
    this.focusSearchCount += 1;
  }

  leaveField(): void {
    this.leaveFieldCount += 1;
  }

  isModalOpen(): boolean {
    return this.modalOpen;
  }
}

export class RecordingDialogs implements BrowserDialogs {
  alerts: string[] = [];
  confirmations: string[] = [];
  confirmAnswer = true;

  alert(message: string): void {
    this.alerts.push(message);
  }

  confirm(message: string): boolean {
    this.confirmations.push(message);
    return this.confirmAnswer;
  }
}

export class RecordingSparks implements SparkEffects {
  colors: string[] = [];

  sparkFrom(_element: unknown, color: string): void {
    this.colors.push(color);
  }
}

/** The shell project selection, driven by the test (`open`, `showOverview`, …). */
export class StubProjectSelection implements ProjectSelectionPort {
  private readonly selection = new ObservableValue<ProjectSelection>({ kind: 'overview' });

  current(): ProjectSelection {
    return this.selection.current();
  }

  subscribe(listener: (selection: ProjectSelection) => void): () => void {
    return this.selection.subscribe(listener);
  }

  selectProject(path: string): void {
    this.selection.set({ kind: 'project', path, status: 'loading' });
  }

  selectOverview(): void {
    this.selection.set({ kind: 'overview' });
  }

  applySavedConfig(): void {}

  open(path: string, config: ProjectConfig): void {
    this.selection.set({ kind: 'project', path, status: 'loading' });
    this.selection.set({ kind: 'project', path, status: 'loaded', origin: 'opened', config });
  }

  fail(path: string): void {
    this.selection.set({ kind: 'project', path, status: 'failed' });
  }

  save(path: string, config: ProjectConfig): void {
    this.selection.set({ kind: 'project', path, status: 'loaded', origin: 'saved', config });
  }
}

export class StubNavigation implements NavigationPort {
  private readonly view = new ObservableValue<ShellViewName>('queue');

  current(): ShellViewName {
    return this.view.current();
  }

  subscribe(listener: (view: ShellViewName) => void): () => void {
    return this.view.subscribe(listener);
  }

  show(view: ShellViewName): void {
    this.view.set(view);
  }
}

export class RecordingNavigationBadges implements NavigationBadgesPort {
  private readonly badges = new ObservableValue<NavigationBadges>({
    queue: 0,
    team: 0,
    worktrees: 0,
    tribunalLive: false,
  });

  current(): NavigationBadges {
    return this.badges.current();
  }

  subscribe(listener: (badges: NavigationBadges) => void): () => void {
    return this.badges.subscribe(listener);
  }

  publish(update: Partial<NavigationBadges>): void {
    this.badges.set({ ...this.badges.current(), ...update });
  }
}
