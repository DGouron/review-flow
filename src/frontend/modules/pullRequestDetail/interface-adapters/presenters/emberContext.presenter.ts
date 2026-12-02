import type { EmberSubject } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { PanelSelection } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import type {
  EmberContextViewModel,
  EmberFormLabelsViewModel,
  EmberMessageViewModel,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/emberChat.viewModel.js';
import { formatActiveEngineLabel } from '@/frontend/shared/aiProviderCatalog.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectConfig, Repository } from '@/frontend/shared/shell/projectSelection.js';

const PULL_REQUEST_SUGGESTIONS = ['risks', 'threads'];
const PROJECT_SUGGESTIONS = ['oldest', 'followups', 'week'];

/** Legacy `activeEngineLabel`: Anthropic / sonnet-4 until a project config says otherwise. */
export function engineLabelOf(config: ProjectConfig | null): string {
  return formatActiveEngineLabel(
    config?.provider ?? 'anthropic',
    config?.model ?? config?.defaultModel ?? 'sonnet-4',
  );
}

export type EmberContextScreen = {
  readonly selection: PanelSelection | null;
  readonly projectPath: string | null;
  readonly repositories: readonly Repository[];
  readonly config: ProjectConfig | null;
};

/** Legacy `resolveActiveProjectName`. */
function projectNameOf(projectPath: string | null, repositories: readonly Repository[]): string {
  if (projectPath === null) return '—';
  const name = repositories.find((repository) => repository.localPath === projectPath)?.name;
  if (name) return name;
  return projectPath.split('/').filter(Boolean).pop() ?? projectPath;
}

/** Legacy `buildEmberContext`, the Ember form labels, bubbles and the question context. */
export class EmberContextPresenter implements Presenter<EmberContextScreen, EmberContextViewModel> {
  constructor(private readonly translator: Translator) {}

  private text(key: string): string {
    return this.translator.translate(`pullRequestDetail.ember.${key}`);
  }

  present(screen: EmberContextScreen): EmberContextViewModel {
    const row = screen.selection?.row ?? null;
    const subject = row
      ? `${row.prefix}${row.mrNumber}`
      : projectNameOf(screen.projectPath, screen.repositories);
    return {
      title: `${this.text('contextLabel')} — ${subject}`,
      engine: engineLabelOf(screen.config),
      summary: row
        ? { kind: 'pullRequest', subject: row.subject, scope: row.scope }
        : { kind: 'project', text: this.text('subtitle') },
      suggestions: (row ? PULL_REQUEST_SUGGESTIONS : PROJECT_SUGGESTIONS).map((key) =>
        this.text(`suggestion.${key}`),
      ),
    };
  }

  formLabels(): EmberFormLabelsViewModel {
    return {
      inputLabel: this.text('inputLabel'),
      send: this.text('send'),
      retry: this.text('retry'),
      placeholder: this.text('placeholder'),
    };
  }

  message(role: 'user' | 'ember', text: string): EmberMessageViewModel {
    return { role, author: role === 'ember' ? `✦ ${this.text('title')}` : this.text('you'), text };
  }

  /** Legacy `ember.unavailable`, announced when the answer failed without a message. */
  unavailable(): string {
    return this.text('unavailable');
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
