import type { EmberSubject } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import { isSendableQuestion } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { SidePanelState } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import {
  showTab,
  visibleSelection,
} from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import type {
  EmberAvatarController,
  EmberAvatarAnimation,
  GlowStrokeCanvas,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberAvatar.controller.js';
import type { EmberContextPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberContext.presenter.js';
import type { EmberConversationPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberConversation.presenter.js';
import {
  emberMessageView,
  emberSuggestionsView,
  emberSummaryView,
  emberTypingView,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/views/emberChat.view.js';
import type {
  AskEmberUseCase,
  EmberAnswerOutcome,
  EmberProgress,
} from '@/frontend/modules/pullRequestDetail/usecases/askEmber.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type {
  ActionRoot,
  DelegatedEvent,
  ViewTarget,
} from '@/frontend/shared/foundation/domSeam.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection, Repository } from '@/frontend/shared/shell/projectSelection.js';
import {
  loadedProjectConfig,
  selectedProjectPath,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

/** One bubble appended to the thread: its body is rewritten while the answer streams. */
export type ThreadBubble = {
  readonly body: ViewTarget;
  readonly classList: { add(token: string): void; remove(token: string): void };
};

/** `#ember-thread`: append-only, so the `role="log"` live region announces new bubbles only. */
export interface ConversationThread {
  append(bubble: SafeHtml): ThreadBubble;
}

export interface QuestionField {
  value: string;
  disabled: boolean;
  placeholder: string;
  focus(): void;
}

/** `#ember-chat-panel`, which scrolls to the latest bubble. */
export interface EmberSection extends ShellElement {
  scrollTop: number;
  readonly scrollHeight: number;
}

export type EmberChatRegions = {
  readonly section: EmberSection;
  readonly avatarCanvas: GlowStrokeCanvas;
  readonly contextTitle: ShellElement;
  readonly contextEngine: ShellElement;
  readonly contextSummary: ViewTarget;
  readonly suggestions: ShellElement;
  readonly thread: ConversationThread;
  readonly status: ShellElement;
  readonly retry: ShellElement;
  readonly form: ActionRoot;
  readonly input: QuestionField;
  readonly inputLabel: ShellElement;
  readonly send: ShellElement;
};

export type EmberChatControllerDependencies = {
  readonly askEmber: AskEmberUseCase;
  readonly presenter: EmberContextPresenter;
  readonly conversationPresenter: EmberConversationPresenter;
  readonly avatar: EmberAvatarController;
  readonly state: ObservableValue<SidePanelState>;
  readonly navigation: NavigationPort;
  readonly language: ReadableValue<Language>;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly repositories: ReadableValue<readonly Repository[]>;
};

type Conversation = {
  readonly regions: EmberChatRegions;
  readonly avatar: EmberAvatarAnimation;
};

/** Legacy `initEmberChat`, `renderEmberContext` and the Ember labels of `renderStaticLabels`. */
export class EmberChatController {
  private conversation: Conversation | null = null;
  private lastQuestion = '';

  constructor(private readonly dependencies: EmberChatControllerDependencies) {}

  mount(regions: EmberChatRegions): () => void {
    const avatar = this.dependencies.avatar.mount(regions.avatarCanvas, 'idle');
    this.conversation = { regions, avatar };
    const submit = (event: DelegatedEvent): void => {
      event.preventDefault();
      void this.ask(null);
    };
    const retry = (): void => void this.ask(this.lastQuestion);
    regions.form.addEventListener('submit', submit);
    regions.retry.addEventListener('click', retry);
    const renderContext = (): void => this.renderContext(regions);
    const stops = [
      this.dependencies.state.subscribe(renderContext),
      this.dependencies.navigation.subscribe(renderContext),
      this.dependencies.projectSelection.subscribe(renderContext),
      this.dependencies.repositories.subscribe(renderContext),
      this.dependencies.language.subscribe(() => {
        this.renderLabels(regions);
        renderContext();
      }),
      delegateActions(regions.suggestions, 'click', {
        'ember-suggestion': (element) => void this.ask(element.dataset.question ?? ''),
      }),
      () => regions.form.removeEventListener('submit', submit),
      () => regions.retry.removeEventListener('click', retry),
    ];
    this.renderLabels(regions);
    renderContext();
    return () => {
      stops.forEach((stop) => stop());
      avatar.stop();
      this.conversation = null;
    };
  }

  /** Asks `question`, or the typed question when `null` (legacy `ask`). */
  async ask(question: string | null): Promise<void> {
    const conversation = this.conversation;
    if (conversation === null) return;
    const { regions, avatar } = conversation;
    const { conversationPresenter, state } = this.dependencies;
    const asked = question ?? regions.input.value;
    if (!isSendableQuestion(asked)) {
      regions.input.focus();
      return;
    }
    state.set(showTab(state.current(), 'ember'));
    this.lastQuestion = asked;
    regions.section.classList.add('ember-chat-panel--active');
    regions.status.textContent = '';
    regions.retry.hidden = true;
    regions.thread.append(emberMessageView(conversationPresenter.question(asked)));
    this.scrollToLatest(regions);
    regions.input.value = '';
    regions.input.disabled = true;
    const answer = regions.thread.append(emberMessageView(conversationPresenter.pendingAnswer()));
    this.scrollToLatest(regions);
    answer.classList.add('is-generating');
    answer.body.innerHTML = emberTypingView().toString();
    const onProgress = (progress: EmberProgress): void => {
      const update = conversationPresenter.progress(progress);
      if (update.kind === 'avatar') avatar.show(update.state);
      else if (update.kind === 'answer') {
        answer.body.innerHTML = update.html.toString();
        this.scrollToLatest(regions);
      } else if (update.kind === 'announce') {
        regions.status.textContent = update.status;
        if (update.answerHtml !== null) answer.body.innerHTML = update.answerHtml.toString();
      } else regions.retry.hidden = update.isHidden;
    };
    let outcome: EmberAnswerOutcome;
    try {
      outcome = await this.dependencies.askEmber.execute({
        question: conversationPresenter.contextualQuestion(asked, this.subject()),
        onProgress,
      });
    } catch {
      return;
    }
    answer.classList.remove('is-generating');
    answer.classList.add(conversationPresenter.finishedClass(outcome));
    this.scrollToLatest(regions);
    regions.input.disabled = false;
    regions.input.focus();
  }

  private subject(): EmberSubject | null {
    const row = this.visibleRow();
    return row ? { prefix: row.prefix, mrNumber: row.mrNumber, subject: row.subject } : null;
  }

  private visibleRow() {
    const { state, navigation } = this.dependencies;
    return visibleSelection(state.current(), navigation.current())?.row ?? null;
  }

  private scrollToLatest(regions: EmberChatRegions): void {
    regions.section.scrollTop = regions.section.scrollHeight;
  }

  private renderLabels(regions: EmberChatRegions): void {
    const labels = this.dependencies.presenter.formLabels();
    regions.inputLabel.textContent = labels.inputLabel;
    regions.send.textContent = labels.send;
    regions.retry.textContent = labels.retry;
    regions.input.placeholder = labels.placeholder;
  }

  private renderContext(regions: EmberChatRegions): void {
    const { state, navigation, projectSelection, repositories } = this.dependencies;
    const selection = projectSelection.current();
    const context = this.dependencies.presenter.present({
      selection: visibleSelection(state.current(), navigation.current()),
      projectPath: selectedProjectPath(selection),
      repositories: repositories.current(),
      config: loadedProjectConfig(selection),
    });
    regions.contextTitle.textContent = context.title;
    regions.contextEngine.textContent = context.engine;
    setHtmlIfChanged(regions.contextSummary, emberSummaryView(context.summary));
    setHtmlIfChanged(regions.suggestions, emberSuggestionsView(context.suggestions));
  }
}
