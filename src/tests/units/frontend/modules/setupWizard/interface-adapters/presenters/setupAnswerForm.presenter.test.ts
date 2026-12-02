import type { AwaitingInputEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { AnswerFeedback } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupAnswerFormPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupAnswerForm.presenter.js';
import { setupWizardTranslations } from '@/frontend/modules/setupWizard/setupWizard.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';

const OPTIONS = [
  { label: 'SOLID', value: 'solid' },
  { label: 'Testing', value: 'testing' },
];

function formOf(
  prompt: AwaitingInputEvent,
  feedback: AnswerFeedback | null = null,
  language: Language = 'fr',
) {
  const translator = new DictionaryTranslator(language, [setupWizardTranslations]);
  return new SetupAnswerFormPresenter(translator).present({ prompt, feedback });
}

describe('SetupAnswerFormPresenter', () => {
  it('text: labels the form with the prompt and offers the default value as placeholder', () => {
    const form = formOf(
      new AwaitingInputEventBuilder()
        .withPrompt('Chemin du projet ?')
        .withDefaultValue('/home/u/cwd')
        .build(),
    );

    expect(form).toEqual({
      stepId: 'add-project',
      kind: 'text',
      label: '// CHEMIN DU PROJET ?',
      control: {
        kind: 'text',
        placeholder: '/home/u/cwd',
        value: null,
        ariaLabel: 'Chemin du projet ?',
        submitLabel: 'Valider',
      },
      error: '',
      errorHidden: true,
    });
  });

  it('text: keeps the typed value next to the failure', () => {
    const form = formOf(new AwaitingInputEventBuilder().build(), {
      failure: 'sessionExpired',
      draft: ['/home/u/api'],
    });

    expect(form.control).toMatchObject({ placeholder: null, value: '/home/u/api' });
    expect(form.error).toBe('// SESSION EXPIRÉE — relancez le wizard');
    expect(form.errorHidden).toBe(false);
  });

  it('confirm: offers the confirm and cancel buttons', () => {
    expect(formOf(new AwaitingInputEventBuilder().asConfirm().build()).control).toEqual({
      kind: 'confirm',
      confirmLabel: 'Confirmer',
      cancelLabel: 'Annuler',
    });
  });

  it('choice: offers one button per option', () => {
    expect(formOf(new AwaitingInputEventBuilder().asChoice(OPTIONS).build()).control).toEqual({
      kind: 'choice',
      options: OPTIONS,
    });
  });

  it('multi-select: keeps the checked options after a failure', () => {
    const form = formOf(new AwaitingInputEventBuilder().asMultiSelect(OPTIONS).build(), {
      failure: 'unreachable',
      draft: ['testing'],
    });

    expect(form.control).toEqual({
      kind: 'multiSelect',
      options: [
        { label: 'SOLID', value: 'solid', checked: false },
        { label: 'Testing', value: 'testing', checked: true },
      ],
      submitLabel: 'Valider',
    });
    expect(form.error).toBe('// ENVOI IMPOSSIBLE — vérifiez la connexion');
  });

  it.each([
    ['choiceNotOffered', 'Le choix sélectionné ne fait pas partie des options proposées'],
    ['selectionNotOffered', 'Une valeur sélectionnée ne fait pas partie des options proposées'],
    ['refused', '// ENTRÉE REFUSÉE par le serveur'],
  ] as const)('explains a %s failure in french', (failure, text) => {
    expect(formOf(new AwaitingInputEventBuilder().build(), { failure, draft: [] }).error).toBe(
      text,
    );
  });

  it('speaks english', () => {
    const form = formOf(
      new AwaitingInputEventBuilder().build(),
      { failure: 'refused', draft: [] },
      'en',
    );

    expect(form.error).toBe('// INPUT REFUSED by the server');
    expect(form.control).toMatchObject({ submitLabel: 'Submit' });
  });
});
