import type {
  TribunalGateway,
  TribunalLiveEventsGateway,
} from '@/frontend/modules/tribunal/entities/tribunal.gateway.js';
import type {
  TribunalHearing,
  TribunalOverview,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';
import type {
  NavigationBadges,
  NavigationBadgesPort,
  NavigationPort,
  ShellViewName,
} from '@/frontend/shared/shell/navigation.js';
import type { Listener } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { TribunalOverviewBuilder } from '@/tests/builders/frontend/tribunalOverview.builder.js';

/** Answers the overview and the hearings by job id; records what was asked. */
export class StubTribunalGateway implements TribunalGateway {
  readonly overviewRequests: string[] = [];
  readonly hearingRequests: string[] = [];
  overview: TribunalOverview | Error = new TribunalOverviewBuilder().build();
  readonly hearings = new Map<string, TribunalHearing | Error>([
    ['gitlab:acme/app:4918', new TribunalHearingBuilder().build()],
  ]);

  async fetchOverview(projectPath: string): Promise<TribunalOverview> {
    this.overviewRequests.push(projectPath);
    if (this.overview instanceof Error) throw this.overview;
    return this.overview;
  }

  async fetchHearing(jobId: string): Promise<TribunalHearing> {
    this.hearingRequests.push(jobId);
    const hearing = this.hearings.get(jobId) ?? new Error(`unknown hearing ${jobId}`);
    if (hearing instanceof Error) throw hearing;
    return hearing;
  }
}

export class StubTribunalLiveEventsGateway implements TribunalLiveEventsGateway {
  private readonly listeners = new Set<() => void>();

  onStateChanged(listener: () => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emitStateChanged(): void {
    for (const listener of this.listeners) listener();
  }
}

/** The active view; `show` notifies like the shell's navigation, even for the same view. */
export class FakeNavigation implements NavigationPort {
  readonly shown: ShellViewName[] = [];
  private readonly view: ObservableValue<ShellViewName>;

  constructor(initialView: ShellViewName = 'queue') {
    this.view = new ObservableValue(initialView);
  }

  current(): ShellViewName {
    return this.view.current();
  }

  subscribe(listener: Listener<ShellViewName>): Unsubscribe {
    return this.view.subscribe(listener);
  }

  show(view: ShellViewName): void {
    this.shown.push(view);
    this.view.set(view);
  }
}

export class RecordingNavigationBadges implements NavigationBadgesPort {
  readonly published: Array<Partial<NavigationBadges>> = [];
  private readonly badges = new ObservableValue<NavigationBadges>({
    queue: 0,
    team: 0,
    worktrees: 0,
    tribunalLive: false,
  });

  current(): NavigationBadges {
    return this.badges.current();
  }

  subscribe(listener: Listener<NavigationBadges>): Unsubscribe {
    return this.badges.subscribe(listener);
  }

  publish(update: Partial<NavigationBadges>): void {
    this.published.push(update);
    this.badges.set({ ...this.badges.current(), ...update });
  }
}
