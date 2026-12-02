import { describe, expect, it } from 'vitest';

import { EmberConversationPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberConversation.presenter.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenterIn(language: Language = 'en'): EmberConversationPresenter {
  return new EmberConversationPresenter(
    new DictionaryTranslator(language, [pullRequestDetailTranslations]),
  );
}

describe('Ember conversation wording', () => {
  it('signs the question and the answer bubbles, in French too', () => {
    expect(presenterIn().question('Why?')).toEqual({ role: 'user', author: 'You', text: 'Why?' });
    expect(presenterIn('fr').pendingAnswer()).toEqual({
      role: 'ember',
      author: '✦ Ember',
      text: '',
    });
    expect(presenterIn('fr').question('Pourquoi ?').author).toBe('Toi');
  });

  it('renders a streamed answer as sanitized markdown', () => {
    const update = presenterIn().progress({
      kind: 'answer',
      text: '**Hi** [x](javascript:void)',
    });

    expect(update.kind).toBe('answer');
    expect(update.kind === 'answer' ? update.html.toString() : '').toBe(
      '<p><strong>Hi</strong> <a href="#" target="_blank" rel="noopener noreferrer">x</a></p>',
    );
  });

  it('announces the answer in the status only, and an error also in the bubble', () => {
    const answered = presenterIn().progress({ kind: 'announce', text: 'Done', errored: false });
    const failed = presenterIn().progress({ kind: 'announce', text: null, errored: true });

    expect(answered).toEqual({ kind: 'announce', status: 'Done', answerHtml: null });
    expect(failed.kind === 'announce' ? failed.status : '').toBe(
      'Ember is unavailable. Try again.',
    );
    expect(failed.kind === 'announce' ? failed.answerHtml?.toString() : '').toBe(
      '<p>Ember is unavailable. Try again.</p>',
    );
  });

  it('passes the avatar state and the retry visibility through', () => {
    expect(presenterIn().progress({ kind: 'avatar', state: 'working' })).toEqual({
      kind: 'avatar',
      state: 'working',
    });
    expect(presenterIn().progress({ kind: 'retry', visible: false })).toEqual({
      kind: 'retry',
      isHidden: true,
    });
  });

  it('ends the answer bubble answered or in error', () => {
    expect(presenterIn().finishedClass({ errored: false })).toBe('is-answered');
    expect(presenterIn().finishedClass({ errored: true })).toBe('is-error');
  });

  it('puts the selected pull request in front of the question', () => {
    const subject = { prefix: '!', mrNumber: 42, subject: 'add login' };

    expect(presenterIn().contextualQuestion('Why?', subject)).toBe(
      'About pull request !42 "add login":\nWhy?',
    );
    expect(presenterIn().contextualQuestion('Why?', null)).toBe('Why?');
  });
});
