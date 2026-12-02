import type {
  AwaitingInputEvent,
  InputOption,
} from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';

/** The value sent back to the CLI, typed by the prompt kind. */
export type SetupAnswer =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'confirm'; readonly value: boolean }
  | { readonly kind: 'choice'; readonly value: string }
  | { readonly kind: 'multiSelect'; readonly value: readonly string[] };

/** What the user did: submitted the form fields, clicked a confirm button or an option button. */
export type AnswerInput =
  | { readonly source: 'fields'; readonly values: readonly string[] }
  | { readonly source: 'confirmation'; readonly confirmed: boolean }
  | { readonly source: 'option'; readonly value: string | null };

export type AnswerRejection = 'choiceNotOffered' | 'selectionNotOffered';

export type AnswerResolution =
  | { readonly kind: 'answer'; readonly answer: SetupAnswer }
  | { readonly kind: 'rejected'; readonly rejection: AnswerRejection }
  | { readonly kind: 'ignored' };

function isOffered(options: readonly InputOption[], value: string): boolean {
  return options.some((option) => option.value === value);
}

function answer(value: SetupAnswer): AnswerResolution {
  return { kind: 'answer', answer: value };
}

function rejected(rejection: AnswerRejection): AnswerResolution {
  return { kind: 'rejected', rejection };
}

/** Turns a user input into the answer of `prompt`, refusing any value that was not offered. */
export function resolveAnswer(prompt: AwaitingInputEvent, input: AnswerInput): AnswerResolution {
  if (prompt.kind === 'text' && input.source === 'fields') {
    return answer({ kind: 'text', value: input.values[0] ?? '' });
  }
  if (prompt.kind === 'confirm' && input.source === 'confirmation') {
    return answer({ kind: 'confirm', value: input.confirmed });
  }
  if (prompt.kind === 'choice' && input.source === 'option') {
    if (input.value === null || !isOffered(prompt.options, input.value)) {
      return rejected('choiceNotOffered');
    }
    return answer({ kind: 'choice', value: input.value });
  }
  if (prompt.kind === 'multiSelect' && input.source === 'fields') {
    if (!input.values.every((value) => isOffered(prompt.options, value))) {
      return rejected('selectionNotOffered');
    }
    return answer({ kind: 'multiSelect', value: input.values });
  }
  return { kind: 'ignored' };
}
