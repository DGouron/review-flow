import type { SafeHtml } from '@/frontend/shared/foundation/html.js';

export type MergedReviewViewModel = {
  readonly isClosed: boolean;
  readonly badgeLabel: string;
  readonly url: string;
  readonly text: string;
};

export type ReviewFileContentViewModel =
  | { readonly kind: 'message'; readonly text: string }
  | { readonly kind: 'markdown'; readonly markup: SafeHtml };

export type ReviewFileViewModel = {
  readonly encodedFilename: string;
  readonly contentId: string;
  readonly isOpen: boolean;
  readonly typeIcon: string;
  readonly typeLabel: string;
  readonly title: string;
  readonly sizeText: string;
  readonly date: string;
  readonly deleteTitle: string;
  readonly content: ReviewFileContentViewModel;
};

export type ReviewFilesListViewModel =
  | { readonly kind: 'empty'; readonly text: string }
  | {
      readonly kind: 'list';
      readonly visible: readonly ReviewFileViewModel[];
      readonly hidden: readonly ReviewFileViewModel[];
      /** `null` when every file fits (5 or fewer). */
      readonly toggle: { readonly isExpanded: boolean; readonly label: string } | null;
    };

export type CompletedReviewsViewModel = {
  readonly isHidden: boolean;
  readonly title: string;
  readonly showLabel: string;
  readonly hideLabel: string;
  readonly countText: string;
  readonly merged: readonly MergedReviewViewModel[];
  readonly files: ReviewFilesListViewModel;
};
