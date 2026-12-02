import type {
  CompletedMergeRequest,
  ReviewFile,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  CompletedReviewsViewModel,
  MergedReviewViewModel,
  ReviewFileContentViewModel,
  ReviewFileViewModel,
  ReviewFilesListViewModel,
} from '@/frontend/modules/reviewQueue/interface-adapters/viewModels/completedReviews.viewModel.js';
import { markdownToHtml } from '@/frontend/shared/format/markdown.js';
import { sanitizeHttpUrl } from '@/frontend/shared/foundation/html.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';

export const VISIBLE_REVIEW_FILES = 5;

export type ReviewFileContent =
  | { readonly kind: 'loaded'; readonly markdown: string }
  | { readonly kind: 'failed' };

export type CompletedReviews = {
  readonly isOverview: boolean;
  readonly platform: ProjectPlatform | null;
  readonly merged: readonly CompletedMergeRequest[];
  readonly files: readonly ReviewFile[];
  readonly isLoadingFiles: boolean;
  readonly openFilename: string | null;
  readonly contents: ReadonlyMap<string, ReviewFileContent>;
  readonly isListExpanded: boolean;
};

/** Legacy file accordion ids: the encoded filename with anything but letters, digits and `-` replaced. */
export function contentIdOf(encodedFilename: string): string {
  return `review-content-${encodedFilename.replace(/[^a-zA-Z0-9-]/g, '-')}`;
}

/** `#completed-reviews-section`: merged and closed merge requests, then the review files. */
export class CompletedReviewsPresenter implements Presenter<
  CompletedReviews,
  CompletedReviewsViewModel
> {
  constructor(private readonly translator: Translator) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`reviewQueue.${key}`, parameters);
  }

  presentDeleteConfirmation(filename: string): string {
    return this.text('confirm.deleteReview', { filename });
  }

  present(completed: CompletedReviews): CompletedReviewsViewModel {
    return {
      isHidden: completed.isOverview,
      title: this.text('section.completedReviews'),
      showLabel: this.text('shell.completed.show'),
      hideLabel: this.text('shell.completed.hide'),
      countText: `(${completed.merged.length + completed.files.length})`,
      merged: completed.merged.map((mergeRequest) => this.mergedReview(mergeRequest)),
      files: this.files(completed),
    };
  }

  private mergedReview(mergeRequest: CompletedMergeRequest): MergedReviewViewModel {
    const isClosed = mergeRequest.state === 'closed';
    const prefix = mergeRequest.platform === 'github' ? '#' : '!';
    return {
      isClosed,
      badgeLabel: this.text(isClosed ? 'badge.closed' : 'badge.merged'),
      url: sanitizeHttpUrl(mergeRequest.url),
      text: `${prefix}${mergeRequest.mrNumber ?? ''} ${mergeRequest.title}`,
    };
  }

  private files(completed: CompletedReviews): ReviewFilesListViewModel {
    if (completed.files.length === 0) {
      return {
        kind: 'empty',
        text: this.text(completed.isLoadingFiles ? 'loading.section' : 'empty.reviewFiles'),
      };
    }
    const files = completed.files.map((file) => this.file(file, completed));
    if (files.length <= VISIBLE_REVIEW_FILES) {
      return { kind: 'list', visible: files, hidden: [], toggle: null };
    }
    const hiddenCount = files.length - VISIBLE_REVIEW_FILES;
    return {
      kind: 'list',
      visible: completed.isListExpanded ? files : files.slice(0, VISIBLE_REVIEW_FILES),
      hidden: completed.isListExpanded ? [] : files.slice(VISIBLE_REVIEW_FILES),
      toggle: {
        isExpanded: completed.isListExpanded,
        label: completed.isListExpanded
          ? this.text('collapsible.showLess')
          : this.text('collapsible.showMore', { count: hiddenCount }),
      },
    };
  }

  private file(file: ReviewFile, completed: CompletedReviews): ReviewFileViewModel {
    const encodedFilename = encodeURIComponent(file.filename);
    const typeLabel =
      file.type === 'review'
        ? this.text('review.type.review')
        : file.type === 'followup'
          ? this.text('review.type.followup')
          : file.type;
    const mrLabel = completed.platform === 'github' ? 'PR' : 'MR';
    return {
      encodedFilename,
      contentId: contentIdOf(encodedFilename),
      isOpen: completed.openFilename === file.filename,
      typeIcon:
        file.type === 'review' ? 'file-text' : file.type === 'followup' ? 'refresh-cw' : 'file',
      typeLabel,
      title: `${mrLabel} ${file.mrNumber}${file.title ? ` - ${file.title}` : ''}`,
      sizeText: `${(file.sizeBytes / 1024).toFixed(1)} KB`,
      date: file.date,
      deleteTitle: this.text('button.delete'),
      content: this.content(completed.contents.get(file.filename) ?? null),
    };
  }

  private content(content: ReviewFileContent | null): ReviewFileContentViewModel {
    if (content === null) return { kind: 'message', text: this.text('status.loading') };
    if (content.kind === 'failed') return { kind: 'message', text: this.text('error.loading') };
    return { kind: 'markdown', markup: markdownToHtml(content.markdown) };
  }
}
