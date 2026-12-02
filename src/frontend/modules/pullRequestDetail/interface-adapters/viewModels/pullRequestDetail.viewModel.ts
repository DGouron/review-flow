export type DetailAuthorViewModel =
  | { readonly kind: 'known'; readonly initials: string; readonly label: string }
  | { readonly kind: 'unknown'; readonly label: string };

export type SlaDetailViewModel = {
  readonly state: string;
  readonly iconName: string;
  readonly title: string;
  readonly badge: string;
  readonly summary: string;
  readonly fillPercent: number;
  readonly warningPercent: number;
};

/** One button of the action row; the `data-*` attributes are rendered when not `null`. */
export type PanelButtonViewModel = {
  readonly kind: 'button';
  readonly action: string;
  readonly className: string;
  readonly label: string;
  readonly iconName: string | null;
  readonly mrId: string | null;
  readonly jobId: string | null;
  readonly mrNumber: number | null;
};

export type PanelLinkViewModel = {
  readonly kind: 'link';
  readonly url: string;
  readonly label: string;
};

export type PanelActionViewModel = PanelButtonViewModel | PanelLinkViewModel;

export type BriefViewModel =
  | { readonly kind: 'idle'; readonly label: string; readonly hint: string }
  | { readonly kind: 'loading'; readonly label: string }
  | {
      readonly kind: 'error';
      readonly message: string;
      readonly detail: string | null;
      readonly retryLabel: string;
    }
  | {
      readonly kind: 'ready';
      readonly title: string;
      readonly engine: string;
      readonly size: string;
      readonly whatLabel: string;
      readonly what: string;
      readonly problemLabel: string;
      readonly problem: string;
      readonly risksLabel: string;
      readonly risks: readonly string[];
      readonly toCheckLabel: string;
      readonly toCheck: readonly string[];
      readonly sizeLabel: string;
      readonly areas: readonly string[];
      readonly digLabel: string;
      readonly copyLabel: string;
      readonly refreshLabel: string;
    };

/** The PR tab (legacy `renderPrDetailHtml` + the brief slot). */
export type PullRequestDetailViewModel = {
  readonly reference: string;
  readonly subject: string;
  readonly author: DetailAuthorViewModel;
  readonly scope: string | null;
  readonly lastActivity: string | null;
  readonly branches: string | null;
  readonly requestedBy: string | null;
  readonly sla: SlaDetailViewModel | null;
  readonly gradeClass: string;
  readonly gradeText: string;
  readonly verdictTitle: string;
  readonly passes: string;
  readonly stats: ReadonlyArray<{ readonly label: string; readonly value: number }>;
  readonly actions: readonly PanelActionViewModel[];
  readonly autoFollowup: {
    readonly mrId: string;
    readonly label: string;
    readonly isChecked: boolean;
  } | null;
  readonly nextLabel: string;
  readonly nextText: string;
  readonly brief: BriefViewModel;
};
