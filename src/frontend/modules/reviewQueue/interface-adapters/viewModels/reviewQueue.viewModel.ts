import type { QueueDensity } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import type { QueueLane } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ReviewSlaState } from '@/frontend/shared/reviewSla/reviewSla.js';

export type QueueTabViewModel = {
  readonly lane: QueueLane;
  readonly label: string;
  readonly actor: string;
  readonly count: number;
  readonly isActive: boolean;
};

export type QueueHeadViewModel = {
  readonly lanesLabel: string;
  readonly tabs: readonly QueueTabViewModel[];
  readonly breachToggle: {
    readonly className: string;
    readonly isPressed: boolean;
    readonly ariaLabel: string;
    readonly label: string;
  };
};

export type QueueContextViewModel = {
  readonly laneName: string;
  readonly laneActor: string;
  readonly description: string;
  readonly slaTarget: string;
  readonly nudgeAll: { readonly label: string; readonly isArmed: boolean } | null;
};

export type SelectOptionViewModel = {
  readonly value: string;
  readonly label: string;
  readonly isSelected: boolean;
};

export type QueueToolbarViewModel = {
  readonly searchQuery: string;
  readonly searchPlaceholder: string;
  readonly searchLabel: string;
  readonly authorLabel: string;
  readonly authorOptions: readonly SelectOptionViewModel[];
  readonly sortLabel: string;
  readonly sortOptions: readonly SelectOptionViewModel[];
  readonly density: QueueDensity;
  readonly densityLabel: string;
  readonly densityTitle: string;
  readonly syncLabel: string;
};

export type ConcentrationBannerViewModel = {
  readonly author: string;
  readonly summary: string;
  readonly filterLabel: string;
  readonly parkLabel: string;
  readonly closeLabel: string;
};

export type GradeCellViewModel =
  | { readonly kind: 'review'; readonly title: string; readonly isRunning: boolean }
  | {
      readonly kind: 'grade';
      readonly grade: string;
      readonly title: string;
      readonly text: string;
    };

export type WaitCellViewModel =
  | { readonly kind: 'review'; readonly text: string; readonly isRunning: boolean }
  | {
      readonly kind: 'sla';
      readonly state: ReviewSlaState;
      readonly title: string;
      readonly label: string;
      readonly isBreach: boolean;
      readonly widthPercent: number;
    }
  | { readonly kind: 'excluded'; readonly text: string };

export type RowActionViewModel =
  | {
      readonly kind: 'approve';
      readonly href: string;
      readonly label: string;
      readonly title: string;
    }
  | { readonly kind: 'followup'; readonly mrId: string; readonly label: string }
  | {
      readonly kind: 'pending';
      readonly pendingId: string;
      readonly confirmLabel: string;
      readonly dismissLabel: string;
    }
  | { readonly kind: 'force'; readonly mrId: string; readonly label: string }
  | {
      readonly kind: 'review';
      readonly jobId: string;
      readonly mrNumber: number;
      readonly tribunalLabel: string | null;
      readonly cancelLabel: string;
    }
  | { readonly kind: 'unpark'; readonly mrId: string; readonly label: string }
  | {
      readonly kind: 'nudge';
      readonly mrId: string;
      readonly label: string;
      readonly isArmed: boolean;
      readonly parkLabel: string;
    };

export type QueueRowViewModel = {
  readonly id: string;
  readonly className: string;
  readonly checkbox: { readonly label: string; readonly isChecked: boolean } | null;
  readonly grade: GradeCellViewModel;
  readonly number: string;
  readonly subject: string;
  readonly breakingTitle: string | null;
  readonly scope: string | null;
  readonly author: { readonly username: string; readonly label: string } | null;
  readonly reason: { readonly text: string; readonly tone: string };
  readonly threads: { readonly text: string; readonly tone: string } | null;
  readonly wait: WaitCellViewModel;
  readonly action: RowActionViewModel;
  readonly explain: {
    readonly label: string;
    readonly ariaLabel: string;
    /** The brief is loading in the PR detail panel: spinner and `aria-busy`. */
    readonly isBusy: boolean;
  } | null;
  readonly openLabel: string;
  readonly url: string;
};

export type QueueTableViewModel = {
  readonly density: QueueDensity;
  readonly emptyText: string | null;
  readonly selectAll: { readonly label: string; readonly isChecked: boolean } | null;
  readonly headers: {
    readonly grade: string;
    readonly pullRequest: string;
    readonly threadsSla: string;
    readonly slaHours: string;
    readonly actions: string;
  };
  readonly rows: readonly QueueRowViewModel[];
};

export type QueuePaginationViewModel = {
  readonly rangeText: string;
  readonly pageText: string;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly isPreviousDisabled: boolean;
  readonly isNextDisabled: boolean;
  readonly hints: readonly { readonly keys: readonly string[]; readonly label: string }[];
};

export type BulkActionViewModel = {
  readonly action: string;
  readonly className: string;
  readonly label: string;
};

export type QueueBulkBarViewModel = {
  readonly countText: string;
  readonly actions: readonly BulkActionViewModel[];
  readonly clearLabel: string;
};

/** The seven slots of `#review-queue`, patched one by one like legacy. */
export type ReviewQueueViewModel = {
  readonly ariaLabel: string;
  readonly head: QueueHeadViewModel;
  readonly context: QueueContextViewModel;
  readonly toolbar: QueueToolbarViewModel;
  readonly banners: readonly ConcentrationBannerViewModel[];
  readonly table: QueueTableViewModel;
  readonly pagination: QueuePaginationViewModel;
  readonly bulkBar: QueueBulkBarViewModel | null;
};
