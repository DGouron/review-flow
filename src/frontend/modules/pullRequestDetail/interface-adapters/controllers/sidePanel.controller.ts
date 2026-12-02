import { needsBriefRequest } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import { buildPullRequestDetail } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.js';
import type { SidePanelState } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import {
  briefOf,
  closePanel,
  explainingIdsOf,
  followDetailRequest,
  leaveProject,
  openPanel,
  showTab,
  visibleSelection,
  withBrief,
} from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import { engineLabelOf } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberContext.presenter.js';
import type { PullRequestBriefPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestBrief.presenter.js';
import type { PullRequestDetailPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestDetail.presenter.js';
import type { SidePanelPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/sidePanel.presenter.js';
import type { TrackingNoticePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/trackingNotice.presenter.js';
import { pullRequestDetailView } from '@/frontend/modules/pullRequestDetail/interface-adapters/views/pullRequestDetail.view.js';
import { panelTabsView } from '@/frontend/modules/pullRequestDetail/interface-adapters/views/sidePanel.view.js';
import type { ExplainPullRequestUseCase } from '@/frontend/modules/pullRequestDetail/usecases/explainPullRequest.usecase.js';
import type { ToggleAutoFollowupUseCase } from '@/frontend/modules/pullRequestDetail/usecases/mergeRequestTracking.usecase.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { ActionHandler } from '@/frontend/shared/foundation/actionDelegation.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type {
  ActionElement,
  ActionRoot,
  DelegatedEvent,
} from '@/frontend/shared/foundation/domSeam.js';
import { trustedHtml } from '@/frontend/shared/foundation/html.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Notifier, SessionActivity } from '@/frontend/shared/shell/activityPorts.js';
import type { ClipboardWriter, IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import {
  loadedProjectConfig,
  selectedProjectPath,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';

export type SidePanelRegions = {
  /** The page: `open-ember` / `close-drawer` clicks and `Escape`. */
  readonly page: ActionRoot;
  readonly panel: ShellElement;
  readonly overlay: ShellElement;
  readonly tabs: ShellElement;
  readonly pullRequest: ShellElement;
  readonly emberSection: ShellElement;
  readonly stepPrevious: ShellElement;
  readonly stepNext: ShellElement;
};

/** Ember asks a question on behalf of the drawer (`Dig deeper with Ember`). */
export interface EmberAsker {
  ask(question: string): void;
}

/** The merge request sheet opens on behalf of the drawer (`History`). */
export interface MergeRequestSheetOpener {
  open(mrId: string): void;
}

export type SidePanelControllerDependencies = {
  readonly state: ObservableValue<SidePanelState>;
  readonly explainPullRequest: ExplainPullRequestUseCase;
  readonly toggleAutoFollowup: ToggleAutoFollowupUseCase;
  readonly sidePanelPresenter: SidePanelPresenter;
  readonly detailPresenter: PullRequestDetailPresenter;
  readonly briefPresenter: PullRequestBriefPresenter;
  readonly noticePresenter: TrackingNoticePresenter;
  readonly language: ReadableValue<Language>;
  readonly navigation: NavigationPort;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly intents: ShellIntents;
  readonly explainingPullRequests: { publish(mrIds: readonly string[]): void };
  readonly sessionActivity: SessionActivity;
  readonly notifier: Notifier;
  readonly clipboard: ClipboardWriter;
  readonly dialogs: BrowserDialogs;
  readonly icons: IconRenderer;
  readonly ember: EmberAsker;
  readonly sheet: MergeRequestSheetOpener;
};

function isChecked(element: ActionElement): boolean {
  return 'checked' in element && element.checked === true;
}

/** Legacy `renderSidePanel`, `selectMergeRequest`, `explainMergeRequest`, drawer and panel actions. */
export class SidePanelController {
  private projectPath: string | null = null;
  private publishedExplainingIds = '[]';

  constructor(private readonly dependencies: SidePanelControllerDependencies) {}

  mount(regions: SidePanelRegions): () => void {
    const { state, intents } = this.dependencies;
    this.projectPath = selectedProjectPath(this.dependencies.projectSelection.current());
    const closeOnEscape = (event: DelegatedEvent): void => {
      if (keyOf(event) === 'Escape') this.change(closePanel);
    };
    regions.page.addEventListener('keydown', closeOnEscape);
    const stops = [
      state.subscribe(() => this.render(regions)),
      this.dependencies.language.subscribe(() => this.render(regions)),
      this.dependencies.navigation.subscribe((view) => {
        if (view === 'tribunal') this.change(closePanel);
        this.render(regions);
      }),
      this.dependencies.projectSelection.subscribe((selection) => this.followProject(selection)),
      intents.openPullRequestDetail.subscribe((request) => {
        this.change((current) => followDetailRequest(current, request));
        if (request.reason === 'explain') void this.explain(false);
      }),
      delegateActions(regions.page, 'click', {
        'open-ember': () => this.openEmber(),
        'close-drawer': () => this.change(closePanel),
        'close-detail': () => this.change(closePanel),
      }),
      delegateActions(regions.panel, 'click', this.panelHandlers()),
      delegateActions(regions.panel, 'change', {
        'toggle-auto-followup': (element) => void this.toggleAutoFollowup(element),
      }),
      () => regions.page.removeEventListener('keydown', closeOnEscape),
    ];
    this.render(regions);
    return () => stops.forEach((stop) => stop());
  }

  private change(transition: (current: SidePanelState) => SidePanelState): void {
    this.dependencies.state.set(transition(this.dependencies.state.current()));
  }

  private followProject(selection: ProjectSelection): void {
    const path = selectedProjectPath(selection);
    if (path !== null && path !== this.projectPath) this.change(leaveProject);
    this.projectPath = path;
  }

  private openEmber(): void {
    const { state, navigation, intents } = this.dependencies;
    if (state.current().selection === null && navigation.current() === 'queue') {
      intents.reviewQueueCommand.request({ kind: 'selectCursorRow' });
    }
    this.change((current) => openPanel(current, 'ember'));
  }

  private requestQueue(kind: 'followup' | 'park' | 'unpark', element: ActionElement): void {
    this.dependencies.intents.reviewQueueCommand.request({
      kind,
      mrId: element.dataset.mrId ?? '',
    });
  }

  private panelHandlers(): Record<string, ActionHandler> {
    const { intents } = this.dependencies;
    return {
      'panel-tab': (element) =>
        this.change((current) => showTab(current, element.dataset.tab === 'pr' ? 'pr' : 'ember')),
      'drawer-step': (element) =>
        intents.reviewQueueCommand.request({
          kind: 'stepSelection',
          step: Number(element.dataset.step),
        }),
      explain: () => void this.explain(false),
      'brief-refresh': () => void this.explain(true),
      'brief-copy': () => void this.copyBrief(),
      'brief-dig': () => this.digIntoBrief(),
      followup: (element) => this.requestQueue('followup', element),
      park: (element) => this.requestQueue('park', element),
      unpark: (element) => this.requestQueue('unpark', element),
      'mark-merged': (element) =>
        intents.reviewQueueCommand.request({
          kind: 'markMerged',
          mrId: element.dataset.mrId ?? '',
          mrNumber: Number(element.dataset.mrNumber),
        }),
      'open-history': (element) => this.dependencies.sheet.open(element.dataset.mrId ?? ''),
      'open-tribunal': (element) => {
        const mrNumber = Number(element.dataset.mrNumber);
        intents.openTribunal.request({
          jobId: element.dataset.jobId || null,
          mrNumber: element.dataset.mrNumber && Number.isFinite(mrNumber) ? mrNumber : null,
        });
      },
    };
  }

  /** Legacy `explainMergeRequest`: only a selected pull request of a loaded project. */
  private async explain(refresh: boolean): Promise<void> {
    const selection = this.dependencies.state.current().selection;
    const projectPath = selection?.projectPath ?? null;
    if (selection === null || projectPath === null) return;
    const mrId = selection.row.id;
    this.change((current) => openPanel(current, 'pr'));
    if (!needsBriefRequest(briefOf(this.dependencies.state.current(), mrId), refresh)) return;
    this.dependencies.sessionActivity.trackAction('other');
    this.change((current) => withBrief(current, mrId, { status: 'loading' }));
    const outcome = await this.dependencies.explainPullRequest.execute({
      projectPath,
      mrNumber: selection.row.mrNumber,
      refresh,
    });
    if (selectedProjectPath(this.dependencies.projectSelection.current()) !== projectPath) return;
    this.change((current) => withBrief(current, mrId, outcome));
  }

  private readyBrief() {
    const state = this.dependencies.state.current();
    if (state.selection === null) return null;
    const brief = briefOf(state, state.selection.row.id);
    return brief.status === 'ready' ? brief.brief : null;
  }

  private async copyBrief(): Promise<void> {
    const brief = this.readyBrief();
    if (brief === null) return;
    const { briefPresenter } = this.dependencies;
    try {
      await this.dependencies.clipboard.write(briefPresenter.copyText(brief));
      this.dependencies.notifier.notify(briefPresenter.copiedToast(), 'success');
    } catch {
      return;
    }
  }

  private digIntoBrief(): void {
    const brief = this.readyBrief();
    if (brief === null) return;
    this.change((current) => openPanel(current, 'ember'));
    this.dependencies.ember.ask(this.dependencies.briefPresenter.digQuestion(brief));
  }

  private async toggleAutoFollowup(element: ActionElement): Promise<void> {
    const outcome = await this.dependencies.toggleAutoFollowup.execute({
      mrId: element.dataset.mrId ?? '',
      projectPath: selectedProjectPath(this.dependencies.projectSelection.current()),
      enabled: isChecked(element),
    });
    const alert = this.dependencies.noticePresenter.present({
      action: 'toggleAutoFollowup',
      outcome,
    });
    if (alert !== null) this.dependencies.dialogs.alert(alert);
  }

  private render(regions: SidePanelRegions): void {
    const { state, navigation, sidePanelPresenter } = this.dependencies;
    const current = state.current();
    const view = sidePanelPresenter.present({ state: current, view: navigation.current() });
    regions.panel.classList.toggle('is-open', view.isOpen);
    regions.panel.setAttribute('aria-hidden', view.isOpen ? 'false' : 'true');
    regions.panel.setAttribute('aria-label', view.panelLabel);
    regions.overlay.hidden = !view.isOpen;
    regions.tabs.setAttribute('aria-label', view.panelLabel);
    regions.stepPrevious.setAttribute('aria-label', view.stepPreviousLabel);
    regions.stepNext.setAttribute('aria-label', view.stepNextLabel);
    let changed = setHtmlIfChanged(regions.tabs, panelTabsView(view.tabs));
    regions.pullRequest.hidden = !view.showsPullRequest;
    const selection = visibleSelection(current, navigation.current());
    const detail =
      view.showsPullRequest && selection !== null
        ? pullRequestDetailView(
            this.dependencies.detailPresenter.present({
              detail: buildPullRequestDetail(selection.row, selection.trackedMergeRequest),
              brief: briefOf(current, selection.row.id),
              engineLabel: engineLabelOf(
                loadedProjectConfig(this.dependencies.projectSelection.current()),
              ),
            }),
          )
        : trustedHtml('');
    changed = setHtmlIfChanged(regions.pullRequest, detail) || changed;
    regions.emberSection.hidden = view.showsPullRequest;
    if (changed) this.dependencies.icons.refresh();
    this.publishExplaining(current);
  }

  private publishExplaining(current: SidePanelState): void {
    const ids = explainingIdsOf(current);
    const key = JSON.stringify(ids);
    if (key === this.publishedExplainingIds) return;
    this.publishedExplainingIds = key;
    this.dependencies.explainingPullRequests.publish(ids);
  }
}
