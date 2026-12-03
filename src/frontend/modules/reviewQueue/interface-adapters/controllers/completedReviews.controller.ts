import type {
  MergeRequestTracking,
  ReviewFile,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { TrackedProject } from '@/frontend/modules/reviewQueue/entities/trackedProject.js';
import type {
  CompletedReviewsPresenter,
  ReviewFileContent,
} from '@/frontend/modules/reviewQueue/interface-adapters/presenters/completedReviews.presenter.js';
import type { QueueNoticePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueNotice.presenter.js';
import {
  mergedReviewsView,
  reviewFilesView,
} from '@/frontend/modules/reviewQueue/interface-adapters/views/completedReviews.view.js';
import type { DeleteReviewFileUseCase } from '@/frontend/modules/reviewQueue/usecases/deleteReviewFile.usecase.js';
import type { LoadReviewFilesUseCase } from '@/frontend/modules/reviewQueue/usecases/loadReviewFiles.usecase.js';
import type { ReadReviewFileUseCase } from '@/frontend/modules/reviewQueue/usecases/readReviewFile.usecase.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { LoadingTracker } from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { IntentChannel, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';
import type { ReviewFilesChange } from '@/frontend/shared/shell/viewSlot.js';

export type CompletedReviewsRegions = {
  readonly section: ShellElement;
  readonly title: ShellElement;
  readonly showLabel: ShellElement;
  readonly hideLabel: ShellElement;
  readonly count: ShellElement;
  readonly merged: ViewRoot;
  readonly files: ViewRoot;
};

export type CompletedReviewsControllerDependencies = {
  readonly loadReviewFiles: LoadReviewFilesUseCase;
  readonly readReviewFile: ReadReviewFileUseCase;
  readonly deleteReviewFile: DeleteReviewFileUseCase;
  readonly tracking: ReadableValue<MergeRequestTracking>;
  readonly presenter: CompletedReviewsPresenter;
  readonly noticePresenter: QueueNoticePresenter;
  readonly dialogs: BrowserDialogs;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly language: ReadableValue<Language>;
  readonly loading: LoadingTracker;
  readonly scheduler: Scheduler;
  readonly icons: IconRenderer;
  /** Another view changed the review files on disk (legacy purge → `fetchReviewFiles`). */
  readonly reviewFilesChanged: Pick<IntentChannel<ReviewFilesChange>, 'subscribe'>;
};

const REVIEW_FILES_POLL_MILLISECONDS = 30_000;

function decodedFilename(encoded: string | undefined): string {
  try {
    return decodeURIComponent(encoded ?? '');
  } catch {
    return encoded ?? '';
  }
}

/**
 * `#completed-reviews-section` (legacy `renderMergedReviews`, `updateReviewFilesUI`,
 * `toggleReviewAccordion`, `deleteReviewFile`, the collapsible list).
 */
export class CompletedReviewsController {
  private regions: CompletedReviewsRegions | null = null;
  private readonly project = new TrackedProject();
  private files: readonly ReviewFile[] = [];
  private isLoadingFiles = false;
  private openFilename: string | null = null;
  private readonly contents = new Map<string, ReviewFileContent>();
  private isListExpanded = false;

  constructor(private readonly dependencies: CompletedReviewsControllerDependencies) {}

  mount(regions: CompletedReviewsRegions): () => void {
    this.regions = regions;
    const { projectSelection, scheduler } = this.dependencies;
    const followProject = (): void => {
      if (this.project.follow(projectSelection.current()) === 'opened') void this.refreshFiles();
      this.render();
    };
    const toggleFile = (encoded: string | undefined): void =>
      void this.toggleFile(decodedFilename(encoded));
    const stops = [
      projectSelection.subscribe(followProject),
      this.dependencies.tracking.subscribe(() => this.render()),
      this.dependencies.language.subscribe(() => this.render()),
      scheduler.every(REVIEW_FILES_POLL_MILLISECONDS, () => void this.refreshFiles()),
      this.dependencies.reviewFilesChanged.subscribe(() => void this.refreshFiles()),
      delegateActions(regions.files, 'click', {
        'toggle-review-file': (element) => toggleFile(element.dataset.filename),
        'delete-review-file': (element) =>
          void this.deleteFile(decodedFilename(element.dataset.filename)),
        'toggle-review-files': () => {
          this.isListExpanded = !this.isListExpanded;
          this.render();
        },
      }),
      delegateActions(regions.files, 'keydown', {
        'toggle-review-file': (element, event) => {
          const key = keyOf(event);
          if (key !== 'Enter' && key !== ' ') return;
          event.preventDefault();
          toggleFile(element.dataset.filename);
        },
      }),
    ];
    followProject();
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  /** Legacy `fetchReviewFiles`: re-rendering the list closes the open review. */
  async refreshFiles(): Promise<void> {
    const { loading } = this.dependencies;
    loading.start('reviewFiles');
    this.isLoadingFiles = true;
    const files = await this.dependencies.loadReviewFiles.execute(this.project.path());
    this.isLoadingFiles = false;
    loading.finish('reviewFiles');
    if (files !== null) this.files = files;
    this.openFilename = null;
    this.render();
  }

  private async toggleFile(filename: string): Promise<void> {
    if (this.openFilename === filename) {
      this.openFilename = null;
      this.render();
      return;
    }
    this.openFilename = filename;
    const cached = this.contents.get(filename);
    if (cached?.kind === 'loaded') {
      this.render();
      return;
    }
    this.contents.delete(filename);
    this.render();
    const markdown = await this.dependencies.readReviewFile.execute(filename);
    this.contents.set(
      filename,
      markdown === null ? { kind: 'failed' } : { kind: 'loaded', markdown },
    );
    this.render();
  }

  private async deleteFile(filename: string): Promise<void> {
    const { dialogs, presenter } = this.dependencies;
    if (!dialogs.confirm(presenter.presentDeleteConfirmation(filename))) return;
    const outcome = await this.dependencies.deleteReviewFile.execute(filename);
    if (outcome.kind === 'reviewFileDeleted') {
      this.contents.delete(filename);
      this.files = this.files.filter((file) => file.filename !== filename);
      this.openFilename = null;
      this.render();
      return;
    }
    for (const notice of this.dependencies.noticePresenter.present(outcome)) {
      if (notice.channel === 'alert') dialogs.alert(notice.message);
    }
  }

  private render(): void {
    const regions = this.regions;
    if (!regions) return;
    const tracking = this.dependencies.tracking.current();
    const viewModel = this.dependencies.presenter.present({
      isOverview: this.project.isOverview(),
      platform: this.project.platform(),
      merged: [...tracking.merged, ...tracking.closed],
      files: this.files,
      isLoadingFiles: this.isLoadingFiles,
      openFilename: this.openFilename,
      contents: this.contents,
      isListExpanded: this.isListExpanded,
    });
    regions.section.hidden = viewModel.isHidden;
    regions.title.textContent = viewModel.title;
    regions.showLabel.textContent = viewModel.showLabel;
    regions.hideLabel.textContent = viewModel.hideLabel;
    regions.count.textContent = viewModel.countText;
    const mergedChanged = setHtmlIfChanged(regions.merged, mergedReviewsView(viewModel));
    const filesChanged = setHtmlIfChanged(regions.files, reviewFilesView(viewModel.files));
    if (mergedChanged || filesChanged) this.dependencies.icons.refresh();
  }
}
