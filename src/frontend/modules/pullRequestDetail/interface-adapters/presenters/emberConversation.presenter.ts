import type { EmberSubject } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type {
  EmberAnswerUpdateViewModel,
  EmberMessageViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/emberChat.viewModel.js';
import type {
  EmberAnswerOutcome,
  EmberProgress,
} from '@/frontend/modules/pullRequestDetail/usecases/askEmber.usecase.js';
import { markdownToHtml } from '@/frontend/shared/format/markdown.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

/** Legacy `initEmberChat` wording: bubbles, streamed answer, announces, final state, question context. */
export class EmberConversationPresenter implements Presenter<
  EmberProgress,
  EmberAnswerUpdateViewModel
> {
  constructor(private readonly translator: Translator) {}

  private text(key: string): string {
    return this.translator.translate(`pullRequestDetail.ember.${key}`);
  }

  present(progress: EmberProgress): EmberAnswerUpdateViewModel {
    return this.progress(progress);
  }

  progress(progress: EmberProgress): EmberAnswerUpdateViewModel {
    switch (progress.kind) {
      case 'avatar':
        return { kind: 'avatar', state: progress.state };
      case 'answer':
        return { kind: 'answer', html: markdownToHtml(progress.text) };
      case 'announce': {
        const status = progress.text ?? this.text('unavailable');
        return {
          kind: 'announce',
          status,
          answerHtml: progress.errored ? markdownToHtml(status) : null,
        };
      }
      case 'retry':
        return { kind: 'retry', isHidden: !progress.visible };
    }
  }

  question(text: string): EmberMessageViewModel {
    return { role: 'user', author: this.text('you'), text };
  }

  pendingAnswer(): EmberMessageViewModel {
    return { role: 'ember', author: `✦ ${this.text('title')}`, text: '' };
  }

  finishedClass(outcome: EmberAnswerOutcome): 'is-error' | 'is-answered' {
    return outcome.errored ? 'is-error' : 'is-answered';
  }

  /** Legacy `contextualQuestion`: the selected pull request is put in front of the question. */
  contextualQuestion(question: string, subject: EmberSubject | null): string {
    if (subject === null) return question;
    const context = this.translator.translate('pullRequestDetail.ember.contextPrompt', {
      prefix: subject.prefix,
      number: subject.mrNumber,
      title: subject.subject,
    });
    return `${context}\n${question}`;
  }
}
