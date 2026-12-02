export type EmberSummaryViewModel =
  | { readonly kind: 'pullRequest'; readonly subject: string; readonly scope: string | null }
  | { readonly kind: 'project'; readonly text: string };

/** The context card heading the Ember tab (legacy `buildEmberContext`). */
export type EmberContextViewModel = {
  readonly title: string;
  readonly engine: string;
  readonly summary: EmberSummaryViewModel;
  readonly suggestions: readonly string[];
};

/** The static labels of the Ember form (legacy `renderStaticLabels`). */
export type EmberFormLabelsViewModel = {
  readonly inputLabel: string;
  readonly send: string;
  readonly retry: string;
  readonly placeholder: string;
};

export type EmberMessageViewModel = {
  readonly role: 'user' | 'ember';
  readonly author: string;
  readonly text: string;
};
