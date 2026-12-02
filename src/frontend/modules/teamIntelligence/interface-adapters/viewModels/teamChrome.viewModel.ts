export type TeamHeaderViewModel = {
  readonly title: string;
  readonly subtitle: string;
  readonly statsLabel: string;
  readonly statsDisabled: boolean;
};

export type PreventiveActionModalViewModel =
  | {
      readonly kind: 'snippet';
      readonly ariaLabel: string;
      readonly title: string;
      readonly closeLabel: string;
      readonly targetLabel: string;
      readonly snippet: string;
      readonly patternId: string;
      readonly targetPath: string;
      readonly copyLabel: string;
      readonly applyLabel: string;
    }
  | { readonly kind: 'none' };

export type TeamActionPlanViewModel = {
  readonly fileName: string;
  readonly mimeType: string;
  readonly markdown: string;
};

export type TeamNoticeViewModel = {
  readonly message: string;
  readonly tone: 'success' | 'error';
};
