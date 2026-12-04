export type SheetOutcomeViewModel = { readonly grade: string; readonly verdict: string };

export type SheetHistoryRowViewModel = {
  readonly typeClass: 'review' | 'followup';
  readonly typeIcon: string;
  readonly typeLabel: string;
  readonly date: string;
  readonly score: SheetOutcomeViewModel | null;
  readonly blocking: number;
  readonly isBlocking: boolean;
};

export type SheetHistoryViewModel =
  | {
      readonly kind: 'table';
      readonly headers: readonly string[];
      readonly rows: readonly SheetHistoryRowViewModel[];
    }
  | { readonly kind: 'empty'; readonly text: string };

export type SheetDetailRowViewModel = {
  readonly icon: string;
  readonly label: string;
  readonly value: string;
};

export type SheetStatViewModel = {
  readonly cardClass: string;
  readonly icon: string;
  readonly label: string;
  readonly value: string;
  readonly detail: string | null;
};

/** Legacy `renderMrSheetContent`. */
export type MergeRequestSheetViewModel = {
  readonly closeLabel: string;
  readonly reference: string;
  readonly title: string;
  readonly assignee: { readonly name: string; readonly initial: string } | null;
  readonly qualityLabel: string;
  readonly outcome: SheetOutcomeViewModel | null;
  readonly target: string;
  readonly keyStats: readonly SheetStatViewModel[];
  readonly diffStats: readonly SheetStatViewModel[];
  readonly tokenUsageTitle: string;
  readonly tokenUsageLoading: string;
  readonly scoreTimelineTitle: string;
  readonly issuesBreakdownTitle: string;
  readonly reviewHistoryTitle: string;
  readonly history: SheetHistoryViewModel;
  readonly detailsTitle: string;
  readonly details: readonly SheetDetailRowViewModel[];
  readonly mrId: string;
  readonly followupLabel: string;
  readonly approveLabel: string | null;
  readonly openLabel: string;
  readonly url: string;
};

export type TokenUsageViewModel =
  | { readonly kind: 'message'; readonly text: string }
  | {
      readonly kind: 'table';
      readonly headers: readonly string[];
      readonly rows: ReadonlyArray<readonly string[]>;
      readonly total: readonly string[];
      readonly signals: readonly string[];
    };
