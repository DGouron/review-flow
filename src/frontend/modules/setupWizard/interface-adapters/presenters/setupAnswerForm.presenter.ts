import type { AwaitingInputEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { AnswerFeedback } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type {
  AnswerControlViewModel,
  AnswerFormViewModel,
} from '@/frontend/modules/setupWizard/interface-adapters/viewModels/setupWizard.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type AnswerFormRequest = {
  readonly prompt: AwaitingInputEvent;
  readonly feedback: AnswerFeedback | null;
};

export class SetupAnswerFormPresenter implements Presenter<AnswerFormRequest, AnswerFormViewModel> {
  constructor(private readonly translator: Translator) {}

  present({ prompt, feedback }: AnswerFormRequest): AnswerFormViewModel {
    return {
      stepId: prompt.step,
      kind: prompt.kind,
      label: `// ${prompt.prompt.toUpperCase()}`,
      control: this.presentControl(prompt, feedback?.draft ?? null),
      error: feedback
        ? this.translator.translate(`setupWizard.form.error.${feedback.failure}`)
        : '',
      errorHidden: feedback === null,
    };
  }

  private presentControl(
    prompt: AwaitingInputEvent,
    draft: readonly string[] | null,
  ): AnswerControlViewModel {
    const submitLabel = this.translator.translate('setupWizard.form.submit');
    switch (prompt.kind) {
      case 'text':
        return {
          kind: 'text',
          placeholder: prompt.defaultValue || null,
          value: draft === null ? null : (draft[0] ?? ''),
          ariaLabel: prompt.prompt,
          submitLabel,
        };
      case 'confirm':
        return {
          kind: 'confirm',
          confirmLabel: this.translator.translate('setupWizard.form.confirm'),
          cancelLabel: this.translator.translate('setupWizard.form.cancel'),
        };
      case 'choice':
        return { kind: 'choice', options: prompt.options };
      case 'multiSelect':
        return { kind: 'multiSelect', options: checkedOptions(prompt, draft), submitLabel };
    }
  }
}

function checkedOptions(prompt: AwaitingInputEvent, draft: readonly string[] | null) {
  return prompt.options.map((option) => ({
    ...option,
    checked: draft?.includes(option.value) ?? false,
  }));
}
