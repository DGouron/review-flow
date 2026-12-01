/**
 * Dashboard module — context card heading the Ember drawer: what Ember is looking at
 * (the selected pull request, or the whole project) and the questions worth asking about it.
 */

import { escapeHtml } from './html.js';

/** @typedef {(key: string, params?: Record<string, string | number>) => string} Translate */

const PULL_REQUEST_SUGGESTIONS = ['ember.suggestion.risks', 'ember.suggestion.threads'];
const PROJECT_SUGGESTIONS = [
  'ember.suggestion.oldest',
  'ember.suggestion.followups',
  'ember.suggestion.week',
];

/**
 * @param {{ subject: string, scope: string | null }} selection
 * @returns {string}
 */
function pullRequestSummaryHtml(selection) {
  const scope = selection.scope ? ` · <strong>${escapeHtml(selection.scope)}</strong>` : '';
  return `${escapeHtml(selection.subject)}${scope}.`;
}

/**
 * @param {{
 *   selection: { prefix: string, mrNumber: number, subject: string, scope: string | null } | null,
 *   projectName: string,
 *   engineLabel: string,
 * }} input
 * @param {Translate} t
 * @returns {{ title: string, engine: string, summaryHtml: string, suggestions: string[] }}
 */
export function buildEmberContext(input, t) {
  const { selection } = input;
  const subject = selection ? `${selection.prefix}${selection.mrNumber}` : input.projectName;
  return {
    title: `${t('ember.contextLabel')} — ${subject}`,
    engine: input.engineLabel,
    summaryHtml: selection ? pullRequestSummaryHtml(selection) : escapeHtml(t('ember.subtitle')),
    suggestions: selection ? PULL_REQUEST_SUGGESTIONS : PROJECT_SUGGESTIONS,
  };
}
