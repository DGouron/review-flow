import type {
  CoReviewerPairing,
  PreventiveActionApplication,
  PreventiveActionOutcome,
  TeamActionsGateway,
  TeamIntelligenceGateway,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { PatternDialog } from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/preventiveActions.controller.js';
import type {
  DownloadedTextFile,
  TeamViewBrowser,
} from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/teamView.controller.js';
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
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

export class StubTeamIntelligenceGateway implements TeamIntelligenceGateway {
  requestedPaths: string[] = [];

  constructor(public answer: TeamIntelligence | Error) {}

  async fetchTeamIntelligence(projectPath: string): Promise<TeamIntelligence> {
    this.requestedPaths.push(projectPath);
    if (this.answer instanceof Error) throw this.answer;
    return this.answer;
  }
}

export class RecordingTeamActionsGateway implements TeamActionsGateway {
  pairings: CoReviewerPairing[] = [];
  applications: PreventiveActionApplication[] = [];
  pairingAnswer: boolean | Error = true;
  applicationAnswer: PreventiveActionOutcome | Error = { kind: 'applied' };

  async toggleCoReviewer(pairing: CoReviewerPairing): Promise<boolean> {
    this.pairings.push(pairing);
    if (this.pairingAnswer instanceof Error) throw this.pairingAnswer;
    return this.pairingAnswer;
  }

  async applyPreventiveAction(
    application: PreventiveActionApplication,
  ): Promise<PreventiveActionOutcome> {
    this.applications.push(application);
    if (this.applicationAnswer instanceof Error) throw this.applicationAnswer;
    return this.applicationAnswer;
  }
}

/** `<dialog id="pattern-action-modal">` without a DOM. */
export class FakePatternDialog extends FakeViewRoot implements PatternDialog {
  open = false;

  showModal(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
  }
}

export class RecordingTeamViewBrowser implements TeamViewBrowser {
  navigations: string[] = [];
  downloads: DownloadedTextFile[] = [];

  navigateTo(url: string): void {
    this.navigations.push(url);
  }

  downloadTextFile(file: DownloadedTextFile): void {
    this.downloads.push(file);
  }
}

export class FakeNavigation extends ObservableValue<ShellViewName> implements NavigationPort {
  constructor(view: ShellViewName = 'queue') {
    super(view);
  }

  show(view: ShellViewName): void {
    this.set(view);
  }
}

export class FakeNavigationBadges
  extends ObservableValue<NavigationBadges>
  implements NavigationBadgesPort
{
  constructor() {
    super({ queue: 0, team: 0, worktrees: 0, tribunalLive: false });
  }

  publish(update: Partial<NavigationBadges>): void {
    this.set({ ...this.current(), ...update });
  }
}

export class FakeProjectSelection
  extends ObservableValue<ProjectSelection>
  implements ProjectSelectionPort
{
  constructor() {
    super({ kind: 'overview' });
  }

  selectProject(path: string): void {
    this.set({ kind: 'project', path, status: 'loading' });
  }

  selectOverview(): void {
    this.set({ kind: 'overview' });
  }

  applySavedConfig(): void {
    const selection = this.current();
    if (selection.kind === 'project' && selection.status === 'loaded') {
      this.set({ ...selection, origin: 'saved' });
    }
  }

  loaded(path: string, config: ProjectConfig = new ProjectConfigBuilder().build()): void {
    this.set({ kind: 'project', path, status: 'loaded', origin: 'opened', config });
  }

  failed(path: string): void {
    this.set({ kind: 'project', path, status: 'failed' });
  }
}
