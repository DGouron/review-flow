import type { DormantCloseRequest } from '@/frontend/modules/reviewQueue/entities/dormantClose.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import { TrackedProject } from '@/frontend/modules/reviewQueue/entities/trackedProject.js';
import type {
  CancelPrompt,
  QueuePrompts,
} from '@/frontend/modules/reviewQueue/interface-adapters/controllers/reviewQueue.controller.js';
import type { QueueModalsPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueModals.presenter.js';
import type { DormantCloseForm } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueModals.presenter.js';
import type { QueueNoticePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueNotice.presenter.js';
import { dormantCloseModalView } from '@/frontend/modules/reviewQueue/interface-adapters/views/dormantCloseModal.view.js';
import type { CancelReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/cancelReview.usecase.js';
import type { CloseDormantMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/closeDormantMergeRequests.usecase.js';
import type { MarkAsMergedUseCase } from '@/frontend/modules/reviewQueue/usecases/markAsMerged.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import { readFieldValues } from '@/frontend/shared/foundation/elementSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Notifier, SessionActivity } from '@/frontend/shared/shell/activityPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

/** `#dormant-close-modal`, a native `<dialog>`. */
export interface DormantDialog extends ViewRoot {
  readonly open: boolean;
  showModal(): void;
  close(): void;
}

export type ConfirmModalRegions = {
  readonly overlay: ShellElement;
  readonly title: ShellElement;
  readonly message: ShellElement;
  readonly back: ShellElement;
  readonly confirm: ShellElement;
};

export type QueueModalsRegions = {
  readonly cancel: ConfirmModalRegions;
  readonly markMerged: ConfirmModalRegions;
  readonly dormantClose: DormantDialog;
};

/** What the queue does once a modal action went through. */
export interface QueueModalEvents {
  afterMarkedAsMerged(mrId: string): Promise<void>;
  afterDormantClosed(mrIds: readonly string[]): Promise<void>;
}

export type QueueModalsControllerDependencies = {
  readonly cancelReview: CancelReviewUseCase;
  readonly markAsMerged: MarkAsMergedUseCase;
  readonly closeDormant: CloseDormantMergeRequestsUseCase;
  readonly presenter: QueueModalsPresenter;
  readonly noticePresenter: QueueNoticePresenter;
  readonly notifier: Notifier;
  readonly sessionActivity: SessionActivity;
  readonly scheduler: Scheduler;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly language: ReadableValue<Language>;
  readonly events: QueueModalEvents;
};

const MODAL_HIDE_DELAY_MILLISECONDS = 200;

/** The cancel and mark-as-merged confirmations and the polite dormant close dialog. */
export class QueueModalsController implements QueuePrompts {
  private regions: QueueModalsRegions | null = null;
  private readonly project = new TrackedProject();
  private cancelTarget: CancelPrompt | null = null;
  private markMergedTarget: string | null = null;
  private dormantForm: DormantCloseForm | null = null;

  constructor(private readonly dependencies: QueueModalsControllerDependencies) {}

  mount(regions: QueueModalsRegions): () => void {
    this.regions = regions;
    const { projectSelection, language } = this.dependencies;
    this.project.follow(projectSelection.current());
    this.renderLabels();
    const stops = [
      projectSelection.subscribe((selection) => void this.project.follow(selection)),
      language.subscribe(() => {
        this.renderLabels();
        this.renderDormantClose();
      }),
      delegateActions(regions.cancel.overlay, 'click', {
        'close-cancel-modal': () => this.closeCancel(),
        'keep-cancel-modal': () => {},
        'confirm-cancel-review': () => void this.confirmCancel(),
      }),
      delegateActions(regions.markMerged.overlay, 'click', {
        'close-mark-merged-modal': () => this.closeMarkMerged(),
        'keep-mark-merged-modal': () => {},
        'confirm-mark-merged': () => void this.confirmMarkMerged(),
      }),
      delegateActions(regions.dormantClose, 'click', {
        'cancel-dormant-close': (_element, event) => {
          event.preventDefault();
          this.closeDormantDialog();
        },
      }),
      delegateActions(regions.dormantClose, 'submit', {
        'submit-dormant-close': (form, event) => {
          event.preventDefault();
          void this.submitDormantClose(readFieldValues(form, 'comment')[0] ?? '');
        },
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  promptCancel(prompt: CancelPrompt): void {
    const regions = this.regions;
    if (!regions) return;
    this.cancelTarget = prompt;
    regions.cancel.title.textContent = this.dependencies.presenter.presentCancelTitle(
      prompt.jobType,
      prompt.mrNumber,
      this.project.platform(),
    );
    this.show(regions.cancel.overlay);
  }

  /** Legacy `showMarkMergedModal`, opened by the PR detail panel (lot 249). */
  promptMarkMerged(mrId: string, mrNumber: number): void {
    const regions = this.regions;
    if (!regions) return;
    this.markMergedTarget = mrId;
    regions.markMerged.title.textContent = this.dependencies.presenter.presentMarkMergedTitle(
      mrNumber,
      this.project.platform(),
    );
    this.show(regions.markMerged.overlay);
  }

  promptDormantClose(request: DormantCloseRequest): void {
    const regions = this.regions;
    if (!regions) return;
    this.dormantForm = { request, comment: null, hasEmptyCommentError: false, isClosing: false };
    this.renderDormantClose();
    regions.dormantClose.showModal();
  }

  private renderLabels(): void {
    const regions = this.regions;
    if (!regions) return;
    const labels = this.dependencies.presenter.presentLabels();
    regions.cancel.message.textContent = labels.cancelMessage;
    regions.cancel.back.textContent = labels.cancelBack;
    regions.cancel.confirm.textContent = labels.cancelConfirm;
    regions.markMerged.message.textContent = labels.markMergedMessage;
    regions.markMerged.back.textContent = labels.markMergedBack;
    regions.markMerged.confirm.textContent = labels.markMergedConfirm;
  }

  /** Legacy: `hidden` goes at once, `visible` on the next frame for the transition. */
  private show(overlay: ShellElement): void {
    overlay.classList.remove('hidden');
    this.dependencies.scheduler.after(0, () => overlay.classList.add('visible'));
  }

  private hide(overlay: ShellElement): void {
    overlay.classList.remove('visible');
    this.dependencies.scheduler.after(MODAL_HIDE_DELAY_MILLISECONDS, () =>
      overlay.classList.add('hidden'),
    );
  }

  private notify(outcome: QueueActionOutcome): void {
    for (const notice of this.dependencies.noticePresenter.present(outcome)) {
      if (notice.channel === 'toast')
        this.dependencies.notifier.notify(notice.message, notice.tone);
    }
  }

  private closeCancel(): void {
    if (this.regions) this.hide(this.regions.cancel.overlay);
    this.cancelTarget = null;
  }

  private closeMarkMerged(): void {
    if (this.regions) this.hide(this.regions.markMerged.overlay);
    this.markMergedTarget = null;
  }

  private async confirmCancel(): Promise<void> {
    const target = this.cancelTarget;
    if (!target?.jobId) return;
    this.dependencies.sessionActivity.trackAction('cancelReview');
    this.closeCancel();
    this.notify(
      await this.dependencies.cancelReview.execute({
        jobId: target.jobId,
        projectPath: this.project.path(),
      }),
    );
  }

  private async confirmMarkMerged(): Promise<void> {
    const mrId = this.markMergedTarget;
    if (!mrId) return;
    this.dependencies.sessionActivity.trackAction('other');
    this.closeMarkMerged();
    const outcome = await this.dependencies.markAsMerged.execute({
      mrId,
      projectPath: this.project.path(),
    });
    this.notify(outcome);
    if (outcome.kind === 'markedAsMerged') await this.dependencies.events.afterMarkedAsMerged(mrId);
  }

  private renderDormantClose(): void {
    if (!this.regions || !this.dormantForm) return;
    setHtmlIfChanged(
      this.regions.dormantClose,
      dormantCloseModalView(this.dependencies.presenter.present(this.dormantForm)),
    );
  }

  private closeDormantDialog(): void {
    if (this.regions?.dormantClose.open) this.regions.dormantClose.close();
  }

  private async submitDormantClose(comment: string): Promise<void> {
    const form = this.dormantForm;
    const projectPath = this.project.path();
    if (!form || projectPath === null) return;
    this.dormantForm = { ...form, comment, hasEmptyCommentError: false, isClosing: true };
    this.renderDormantClose();
    const result = await this.dependencies.closeDormant.execute({
      projectPath,
      mrIds: form.request.mrIds,
      comment,
    });
    if (result.kind === 'invalidComment') {
      this.dormantForm = { ...form, comment, hasEmptyCommentError: true, isClosing: false };
      this.renderDormantClose();
      return;
    }
    this.closeDormantDialog();
    if (result.outcome.kind === 'dormantClosed') {
      await this.dependencies.events.afterDormantClosed(form.request.mrIds);
    }
    this.notify(result.outcome);
  }
}
