import type { DormantCloseRequest } from '@/frontend/modules/reviewQueue/entities/dormantClose.js';
import type {
  ConfirmModalLabelsViewModel,
  DormantCloseModalViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/queueModals.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';

export type DormantCloseForm = {
  readonly request: DormantCloseRequest;
  /** `null` until the reader edits it: the polite default comment of the reader's language. */
  readonly comment: string | null;
  readonly hasEmptyCommentError: boolean;
  readonly isClosing: boolean;
};

/** Legacy `getMrLabel`: `PR` on GitHub, `MR` otherwise. */
export function mergeRequestLabelOf(platform: ProjectPlatform | null): string {
  return platform === 'github' ? 'PR' : 'MR';
}

/** The cancel, mark-as-merged and polite dormant close modals. */
export class QueueModalsPresenter implements Presenter<
  DormantCloseForm,
  DormantCloseModalViewModel
> {
  constructor(private readonly translator: Translator) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`reviewQueue.${key}`, parameters);
  }

  presentLabels(): ConfirmModalLabelsViewModel {
    return {
      cancelMessage: this.text('modal.cancel.message'),
      cancelBack: this.text('modal.back'),
      cancelConfirm: this.text('modal.confirm'),
      markMergedMessage: this.text('modal.markMerged.message'),
      markMergedBack: this.text('modal.markMerged.back'),
      markMergedConfirm: this.text('modal.markMerged.confirm'),
    };
  }

  presentCancelTitle(
    jobType: 'review' | 'followup',
    mrNumber: number,
    platform: ProjectPlatform | null,
  ): string {
    const type = this.text(`review.type.${jobType}`).toLowerCase();
    return this.text('modal.cancel.title', {
      type,
      label: mergeRequestLabelOf(platform),
      number: mrNumber,
    });
  }

  presentMarkMergedTitle(mrNumber: number, platform: ProjectPlatform | null): string {
    return this.text('modal.markMerged.title', {
      label: mergeRequestLabelOf(platform),
      number: mrNumber,
    });
  }

  present(form: DormantCloseForm): DormantCloseModalViewModel {
    const { request } = form;
    const platform = request.platform === 'gitlab' ? 'GitLab' : 'GitHub';
    const parameters = { count: request.count, platform };
    return {
      title: this.text('dormantClose.title', parameters),
      authorLabel: this.text('dormantClose.authorLabel'),
      author: request.author ? `@${request.author}` : this.text('dormantClose.multipleAuthors'),
      countLabel: this.text('dormantClose.countLabel'),
      count: String(request.count),
      repositoryLabel: this.text('dormantClose.repoLabel'),
      repository: request.repository,
      branchNote: this.text('dormantClose.branchNote'),
      commentLabel: this.text('dormantClose.commentLabel'),
      comment: form.comment ?? this.text('dormantClose.defaultComment'),
      error: form.hasEmptyCommentError ? this.text('dormantClose.emptyComment') : '',
      cancelLabel: this.text('dormantClose.cancel'),
      submitLabel: form.isClosing
        ? this.text('dormantClose.closing')
        : this.text('dormantClose.confirm', parameters),
      isClosing: form.isClosing,
    };
  }
}
