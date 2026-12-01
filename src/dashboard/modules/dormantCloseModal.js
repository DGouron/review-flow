/**
 * Dashboard module — polite dormant close confirmation modal (SPEC-238).
 *
 * Pure humble renderer: builds the confirmation modal viewmodel (author, PR count,
 * repository, platform label, language-matched default closing comment) and renders
 * the dialog form HTML without touching the DOM.
 */

import { escapeHtml } from './html.js';

const DEFAULT_COMMENT_BY_LANGUAGE = {
  fr: 'Cette pull request est fermée en raison de son inactivité afin de garder la file de review lisible. La branche Git reste intacte et peut être rouverte à tout moment.',
  en: 'This pull request is being closed due to inactivity to keep the review queue clean. The Git branch remains intact and can be reopened at any time.',
};

const EMPTY_COMMENT_ERROR = 'Le commentaire de fermeture est obligatoire';

/**
 * @param {'en' | 'fr'} language
 * @returns {string}
 */
export function defaultPoliteCloseComment(language) {
  return language === 'fr' ? DEFAULT_COMMENT_BY_LANGUAGE.fr : DEFAULT_COMMENT_BY_LANGUAGE.en;
}

/**
 * @param {{
 *   author: string | null,
 *   count: number,
 *   repository: string,
 *   platform: 'github' | 'gitlab',
 *   mrIds: string[],
 *   language: 'en' | 'fr',
 * }} input
 */
export function buildDormantCloseModalModel(input) {
  return {
    author: input.author ?? null,
    count: input.count,
    repository: input.repository,
    platform: input.platform,
    platformLabel: input.platform === 'gitlab' ? 'GitLab' : 'GitHub',
    mrIds: [...input.mrIds],
    defaultComment: defaultPoliteCloseComment(input.language),
  };
}

/**
 * @param {string} value
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function validateCloseComment(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { ok: false, message: EMPTY_COMMENT_ERROR };
  }
  return { ok: true };
}

/**
 * @param {ReturnType<typeof buildDormantCloseModalModel>} model
 * @param {(key: string, params?: Record<string, string | number>) => string} t
 * @returns {string}
 */
export function renderDormantCloseModalHtml(model, t) {
  const authorLabel = model.author ? `@${model.author}` : t('dormantClose.multipleAuthors');
  return `
    <form class="dormant-close-modal__form" method="dialog">
      <h2 class="settings-modal__title">${escapeHtml(t('dormantClose.title', { count: model.count, platform: model.platformLabel }))}</h2>
      <div class="dormant-close-modal__summary">
        <div><strong>${escapeHtml(t('dormantClose.authorLabel'))}</strong> ${escapeHtml(authorLabel)}</div>
        <div><strong>${escapeHtml(t('dormantClose.countLabel'))}</strong> ${escapeHtml(String(model.count))}</div>
        <div><strong>${escapeHtml(t('dormantClose.repoLabel'))}</strong> <span class="mono">${escapeHtml(model.repository)}</span></div>
      </div>
      <p class="settings-modal__hint">${escapeHtml(t('dormantClose.branchNote'))}</p>
      <label class="settings-modal__field">
        <span class="settings-modal__label">${escapeHtml(t('dormantClose.commentLabel'))}</span>
        <textarea name="comment" rows="4" class="settings-modal__input dormant-close-modal__textarea">${escapeHtml(model.defaultComment)}</textarea>
      </label>
      <p class="settings-modal__error dormant-close-modal__error" aria-live="polite"></p>
      <div class="settings-modal__actions">
        <button type="button" class="btn btn-ghost dormant-close-modal__cancel">${escapeHtml(t('dormantClose.cancel'))}</button>
        <button type="submit" class="btn btn-primary dormant-close-modal__submit">${escapeHtml(t('dormantClose.confirm', { count: model.count, platform: model.platformLabel }))}</button>
      </div>
    </form>
  `.trim();
}
