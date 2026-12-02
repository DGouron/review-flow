export type SectionHeadViewModel = {
  readonly title: string;
  readonly subtitle: string | null;
};

export type CycleSectionViewModel =
  | {
      readonly kind: 'insufficient';
      readonly ariaLabel: string;
      readonly head: SectionHeadViewModel;
      readonly emptyText: string;
    }
  | {
      readonly kind: 'breakdown';
      readonly ariaLabel: string;
      readonly head: SectionHeadViewModel;
      readonly jumpLabel: string;
      readonly segments: readonly { readonly className: string; readonly widthStyle: string }[];
      readonly phases: readonly {
        readonly className: string;
        readonly title: string;
        readonly value: string;
        readonly hint: string;
      }[];
    };

export type PatternActionViewModel =
  | { readonly kind: 'applied'; readonly label: string }
  | {
      readonly kind: 'budget';
      readonly patternId: string;
      readonly maxDiffLines: string;
      readonly label: string;
    }
  | { readonly kind: 'preview'; readonly patternId: string; readonly label: string };

export type PatternCardViewModel = {
  readonly className: string;
  readonly title: string;
  readonly figures: string;
  readonly impact: string;
  readonly scopes: readonly string[];
  readonly trendClassName: string;
  readonly trendLabel: string;
  readonly action: PatternActionViewModel;
  readonly seePullRequests: { readonly scope: string; readonly label: string } | null;
};

export type PatternsSectionViewModel =
  | {
      readonly kind: 'empty';
      readonly ariaLabel: string;
      readonly head: SectionHeadViewModel;
      readonly emptyText: string;
    }
  | {
      readonly kind: 'list';
      readonly ariaLabel: string;
      readonly head: SectionHeadViewModel;
      readonly analysedLabel: string;
      readonly patterns: readonly PatternCardViewModel[];
    };

export type SiloActionViewModel =
  | {
      readonly kind: 'unpair';
      readonly scope: string;
      readonly label: string;
      readonly title: string;
    }
  | {
      readonly kind: 'pair';
      readonly scope: string;
      readonly coReviewer: string;
      readonly label: string;
    }
  | { readonly kind: 'none' };

export type SiloRowViewModel = {
  readonly className: string;
  readonly scope: string;
  readonly busFactorClassName: string;
  readonly busFactorLabel: string;
  readonly ownerLabel: string;
  readonly action: SiloActionViewModel;
};

export type SilosSectionViewModel =
  | {
      readonly kind: 'empty';
      readonly ariaLabel: string;
      readonly head: SectionHeadViewModel;
      readonly emptyText: string;
    }
  | {
      readonly kind: 'list';
      readonly ariaLabel: string;
      readonly head: SectionHeadViewModel;
      readonly silos: readonly SiloRowViewModel[];
    };

export type LoadBarViewModel = {
  readonly username: string;
  readonly labelClassName: string;
  readonly label: string;
  readonly barClassName: string;
  readonly widthStyle: string;
};

export type LoadSectionViewModel = {
  readonly ariaLabel: string;
  readonly head: SectionHeadViewModel;
  readonly medianLabel: string | null;
  readonly body:
    | { readonly kind: 'empty'; readonly emptyText: string }
    | { readonly kind: 'bars'; readonly bars: readonly LoadBarViewModel[] };
  readonly dormant: { readonly countLabel: string; readonly jumpLabel: string } | null;
};

export type MemberCounterViewModel =
  | {
      readonly kind: 'lane';
      readonly lane: string;
      readonly className: string;
      readonly label: string;
    }
  | { readonly kind: 'sla'; readonly className: string; readonly label: string };

export type MemberCardViewModel = {
  readonly className: string;
  readonly initials: string;
  readonly author: string;
  readonly handle: string;
  readonly loadClassName: string;
  readonly loadLabel: string;
  readonly domainsLabel: string;
  readonly domains:
    | { readonly kind: 'scopes'; readonly scopes: readonly string[] }
    | { readonly kind: 'none'; readonly label: string };
  readonly counters: readonly MemberCounterViewModel[];
  readonly supportLabel: string;
  readonly supportText: string;
};

export type TeamTabViewModel = {
  readonly id: string;
  readonly tab: string;
  readonly panelId: string;
  readonly className: string;
  readonly ariaSelected: 'true' | 'false';
  readonly label: string;
};

export type TeamFlowViewModel = {
  readonly cycle: CycleSectionViewModel;
  readonly patterns: PatternsSectionViewModel;
  readonly silos: SilosSectionViewModel;
  readonly load: LoadSectionViewModel;
};

export type TeamBoardViewModel = {
  readonly kind: 'board';
  readonly tabsLabel: string;
  readonly exportLabel: string;
  readonly tabs: readonly TeamTabViewModel[];
  readonly flowPanelHidden: boolean;
  readonly supportPanelHidden: boolean;
  readonly flow: TeamFlowViewModel;
  readonly members: readonly MemberCardViewModel[];
};

/** `#team-tab-content`: a placeholder sentence or the board. */
export type TeamContentViewModel =
  | { readonly kind: 'initial'; readonly text: string }
  | { readonly kind: 'loading'; readonly text: string }
  | { readonly kind: 'failed'; readonly text: string }
  | { readonly kind: 'cleared'; readonly text: string }
  | TeamBoardViewModel;
