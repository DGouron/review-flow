import type { PreventiveActionApplication } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { DefectPattern } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import { snippetActionOf } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { TeamNotice } from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import type { PreventiveActionModalPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/preventiveActionModal.presenter.js';
import type { TeamNoticePresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamNotice.presenter.js';
import { preventiveActionModalView } from '@/frontend/modules/teamIntelligence/interface-adapters/views/preventiveActionModal.view.js';
import type { ApplyPreventiveActionUseCase } from '@/frontend/modules/teamIntelligence/usecases/applyPreventiveAction.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { ActionElement, ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { ClipboardWriter } from '@/frontend/shared/shell/browserPorts.js';

const DEFAULT_BUDGET_PATTERN_ID = 'oversized-pr';
const DEFAULT_MAX_DIFF_LINES = 600;

/** `<dialog id="pattern-action-modal">`: real dialogs satisfy it structurally. */
export interface PatternDialog extends ViewRoot {
  readonly open: boolean;
  showModal(): void;
  close(): void;
}

/** What the team view knows that the preventive actions need. */
export type PreventiveActionContext = {
  patternById(patternId: string): DefectPattern | null;
  projectPath(): string | null;
  afterApplied(): void;
};

export type PreventiveActionsControllerDependencies = {
  applyPreventiveAction: ApplyPreventiveActionUseCase;
  modalPresenter: PreventiveActionModalPresenter;
  noticePresenter: TeamNoticePresenter;
  notifier: Notifier;
  clipboard: ClipboardWriter;
};

/** Legacy `openPreventiveActionModal`, `copyPatternSnippet`, `apply…PreventiveAction`. */
export class PreventiveActionsController {
  constructor(private readonly dependencies: PreventiveActionsControllerDependencies) {}

  mount(dialog: PatternDialog, context: PreventiveActionContext): () => void {
    return delegateActions(dialog, 'click', {
      'close-pattern-modal': () => this.close(dialog),
      'copy-pattern-snippet': (element) => void this.copySnippet(element, context),
      'confirm-apply-pattern': (element) => void this.applySnippet(dialog, element, context),
    });
  }

  open(dialog: PatternDialog, pattern: DefectPattern): void {
    dialog.innerHTML = preventiveActionModalView(
      this.dependencies.modalPresenter.present(pattern),
    ).toString();
    if (!dialog.open) dialog.showModal();
  }

  async applyBudget(element: ActionElement, context: PreventiveActionContext): Promise<void> {
    const projectPath = context.projectPath();
    if (projectPath === null) return;
    await this.apply(
      {
        kind: 'config-budget',
        projectPath,
        patternId: element.dataset.patternId ?? DEFAULT_BUDGET_PATTERN_ID,
        maxDiffLines: Number(element.dataset.maxDiffLines) || DEFAULT_MAX_DIFF_LINES,
      },
      context,
    );
  }

  private close(dialog: PatternDialog): void {
    if (dialog.open) dialog.close();
  }

  private async copySnippet(
    element: ActionElement,
    context: PreventiveActionContext,
  ): Promise<void> {
    const action = snippetActionOf(context.patternById(element.dataset.patternId ?? ''));
    if (action === null) return;
    try {
      await this.dependencies.clipboard.write(action.snippet);
      this.notify({ kind: 'snippetCopied' });
    } catch {
      return;
    }
  }

  private async applySnippet(
    dialog: PatternDialog,
    element: ActionElement,
    context: PreventiveActionContext,
  ): Promise<void> {
    const projectPath = context.projectPath();
    const patternId = element.dataset.patternId ?? '';
    const action = snippetActionOf(context.patternById(patternId));
    if (projectPath === null || action === null) return;
    await this.apply(
      {
        kind: 'snippet',
        projectPath,
        patternId,
        targetRelativePath: element.dataset.targetPath ?? '',
        content: action.snippet,
      },
      context,
      () => this.close(dialog),
    );
  }

  private async apply(
    application: PreventiveActionApplication,
    context: PreventiveActionContext,
    beforeNotice: () => void = () => {},
  ): Promise<void> {
    const result = await this.dependencies.applyPreventiveAction.execute(application);
    if (result.kind === 'applied') {
      beforeNotice();
      this.notify({ kind: 'patternApplied' });
      context.afterApplied();
    } else if (result.kind === 'refused') {
      this.notify({ kind: 'patternRefused', reason: result.reason });
    }
  }

  private notify(notice: TeamNotice): void {
    const viewModel = this.dependencies.noticePresenter.present(notice);
    this.dependencies.notifier.notify(viewModel.message, viewModel.tone);
  }
}
