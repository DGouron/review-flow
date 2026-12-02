import { needsBriefRequest } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type {
  ActiveProject,
  PullRequestBriefGateway,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type {
  SidePanelState,
  SidePanelStore,
} from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import {
  briefOf,
  openPanel,
  withBrief,
} from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { SessionActivity } from '@/frontend/shared/shell/activityPorts.js';

/** `refresh`: `Regenerate` asks again for a brief already written. */
export type ExplainRequest = { readonly refresh: boolean };

/**
 * Legacy `explainMergeRequest`: only the selected pull request of a loaded project; the drawer
 * opens on its PR tab; a ready or loading brief is not asked again unless regenerated; the request
 * counts as a useful action; a brief answered after another project was chosen is dropped.
 */
export class ExplainPullRequestUseCase implements UseCase<ExplainRequest, Promise<void>> {
  constructor(
    private readonly briefGateway: PullRequestBriefGateway,
    private readonly sidePanel: SidePanelStore,
    private readonly activeProject: ActiveProject,
    private readonly activity: Pick<SessionActivity, 'trackAction'>,
  ) {}

  async execute(request: ExplainRequest): Promise<void> {
    const selection = this.sidePanel.current().selection;
    const projectPath = selection?.projectPath ?? null;
    if (selection === null || projectPath === null) return;
    const mrId = selection.row.id;
    this.change((current) => openPanel(current, 'pr'));
    if (!needsBriefRequest(briefOf(this.sidePanel.current(), mrId), request.refresh)) return;
    this.activity.trackAction('other');
    this.change((current) => withBrief(current, mrId, { status: 'loading' }));
    const outcome = await this.briefGateway.requestBrief({
      projectPath,
      mrNumber: selection.row.mrNumber,
      refresh: request.refresh,
    });
    if (this.activeProject.path() !== projectPath) return;
    this.change((current) => withBrief(current, mrId, outcome));
  }

  private change(transition: (current: SidePanelState) => SidePanelState): void {
    this.sidePanel.set(transition(this.sidePanel.current()));
  }
}
