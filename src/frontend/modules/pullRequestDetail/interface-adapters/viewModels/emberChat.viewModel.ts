import type { EmberAvatarState } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';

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

/** What one step of the streamed answer changes in the conversation. */
export type EmberAnswerUpdateViewModel =
  | { readonly kind: 'avatar'; readonly state: EmberAvatarState }
  | { readonly kind: 'answer'; readonly html: SafeHtml }
  | { readonly kind: 'announce'; readonly status: string; readonly answerHtml: SafeHtml | null }
  | { readonly kind: 'retry'; readonly isHidden: boolean };
