import type {
  EmberMessageViewModel,
  EmberSummaryViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/emberChat.viewModel.js';
import { markdownToHtml } from '@/frontend/shared/format/markdown.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

/** `#ember-context-summary`: the subject with its scope in bold, or the project line. */
export function emberSummaryView(summary: EmberSummaryViewModel): SafeHtml {
  if (summary.kind === 'project') return html`${summary.text}`;
  const scope = summary.scope ? html` · <strong>${summary.scope}</strong>` : '';
  return html`${summary.subject}${scope}.`;
}

/** `#ember-suggestions`. */
export function emberSuggestionsView(suggestions: readonly string[]): SafeHtml {
  return html`${suggestions.map(
    (suggestion) =>
      html`<button type="button" class="ember-suggestion" data-action="ember-suggestion" data-question="${suggestion}">${suggestion}</button>`,
  )}`;
}

/** One bubble of `#ember-thread` (legacy `appendBubble`). */
export function emberMessageView(message: EmberMessageViewModel): SafeHtml {
  return html`<div class="ember-chat-panel__msg ember-chat-panel__msg--${message.role}"><div class="ember-chat-panel__author">${message.author}</div><div class="ember-chat-panel__body">${message.text}</div></div>`;
}

/** The dots shown in an answer bubble until the first chunk arrives. */
export function emberTypingView(): SafeHtml {
  return html`<span class="ember-typing" aria-hidden="true"><i></i><i></i><i></i></span>`;
}

/** An answer (or an error message) rendered as markdown, like the review reports. */
export function emberAnswerView(text: string): SafeHtml {
  return markdownToHtml(text);
}
