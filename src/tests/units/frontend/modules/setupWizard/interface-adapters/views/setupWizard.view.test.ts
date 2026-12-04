import type {
  AnswerFormViewModel,
  StepRowViewModel,
} from '@/frontend/modules/setupWizard/interface-adapters/viewModels/setupWizard.viewModel.js';
import {
  answerFormView,
  avatarFormView,
  bannersView,
  plainTextView,
  stepRowsView,
} from '@/frontend/modules/setupWizard/interface-adapters/views/setupWizard.view.js';

const TEXT_FORM: AnswerFormViewModel = {
  stepId: 'add-project',
  kind: 'text',
  label: '// CHEMIN DU PROJET ?',
  control: {
    kind: 'text',
    placeholder: null,
    value: null,
    ariaLabel: 'Chemin du projet ?',
    submitLabel: 'Valider',
  },
  error: '',
  errorHidden: true,
};

const BLOCKED_ROW: StepRowViewModel = {
  stepId: 'pipeline',
  status: 'blocked',
  statusModifier: 'blocked',
  label: '// PIPELINE',
  statusLabel: 'BLOCKED',
  message: 'Aucun remote <git>',
  remediation: 'Ajoutez un remote git',
  form: null,
};

describe('setup wizard views', () => {
  it('step row: legacy classes, data attributes, escaped message and remediation', () => {
    const markup = stepRowsView([BLOCKED_ROW]).toString();

    expect(markup).toContain(
      '<li class="setup-step setup-step--blocked" data-step-id="pipeline" data-status="blocked">',
    );
    expect(markup).toContain(
      '<span class="setup-step-dot setup-step-dot--blocked" aria-hidden="true">',
    );
    expect(markup).toContain('<span class="setup-step-label">// PIPELINE</span>');
    expect(markup).toContain(
      '<span class="setup-step-status" data-status="blocked">BLOCKED</span>',
    );
    expect(markup).toContain('<div class="setup-step-message">Aucun remote &lt;git&gt;</div>');
    expect(markup).toContain('<div class="setup-step-remediation">Ajoutez un remote git</div>');
    expect(markup.match(/class="setup-corner /g)).toHaveLength(4);
  });

  it('step row: no message nor remediation markup when absent, form inside the body', () => {
    const markup = stepRowsView([
      { ...BLOCKED_ROW, message: null, remediation: null, form: TEXT_FORM },
    ]).toString();

    expect(markup).not.toContain('setup-step-message');
    expect(markup).not.toContain('setup-step-remediation');
    expect(markup).toMatch(
      /<div class="setup-step-body">[\s\S]*<form class="setup-form"[\s\S]*<\/div>\s*<\/li>/,
    );
  });

  it('banners: resume, done, instructions and warning markup', () => {
    const markup = bannersView([
      { kind: 'resume', text: '// REPRISE — Étape 5/10' },
      { kind: 'done', text: '// SETUP TERMINÉ' },
      { kind: 'instructions', title: '// INSTRUCTIONS', lines: ['Run <claude> login'] },
      { kind: 'warning', title: '// ATTENTION', message: 'Daemon already running' },
    ]).toString();

    expect(markup).toBe(
      '<div class="setup-banner setup-banner--resume" role="status">// REPRISE — Étape 5/10</div>' +
        '<div class="setup-banner setup-banner--done" role="status">// SETUP TERMINÉ</div>' +
        '<div class="setup-banner setup-banner--instructions" role="status"><div class="setup-banner-title">// INSTRUCTIONS</div><ul><li>Run &lt;claude&gt; login</li></ul></div>' +
        '<div class="setup-banner setup-banner--warning" role="status"><span class="setup-banner-title">// ATTENTION</span> Daemon already running</div>',
    );
  });

  it('text form: delegated submit, hidden error slot, optional placeholder and kept value', () => {
    const bare = answerFormView(TEXT_FORM).toString();
    const filled = answerFormView({
      ...TEXT_FORM,
      control: {
        kind: 'text',
        placeholder: '/home/u/cwd',
        value: '/home/u/api',
        ariaLabel: 'Chemin du projet ?',
        submitLabel: 'Valider',
      },
      error: '// ENTRÉE REFUSÉE par le serveur',
      errorHidden: false,
    }).toString();

    expect(bare).toContain(
      '<form class="setup-form" data-step-id="add-project" data-kind="text" data-action="answer-setup-prompt">',
    );
    expect(bare).toContain(
      '<input class="setup-form-input" type="text" name="value" autocomplete="off" aria-label="Chemin du projet ?">',
    );
    expect(bare).toContain(
      '<button class="setup-form-submit btn btn-primary" type="submit">Valider</button>',
    );
    expect(bare).toContain('<div class="setup-form-error" role="alert" hidden></div>');
    expect(filled).toContain('placeholder="/home/u/cwd" value="/home/u/api"');
    expect(filled).toContain(
      '<div class="setup-form-error" role="alert">// ENTRÉE REFUSÉE par le serveur</div>',
    );
  });

  it('confirm form: two delegated buttons carrying their value', () => {
    const markup = answerFormView({
      ...TEXT_FORM,
      kind: 'confirm',
      control: { kind: 'confirm', confirmLabel: 'Confirmer', cancelLabel: 'Annuler' },
    }).toString();

    expect(markup).toContain(
      '<button class="setup-form-confirm btn btn-primary" type="button" data-action="confirm-setup-prompt" data-confirm-value="true">Confirmer</button>',
    );
    expect(markup).toContain(
      '<button class="setup-form-cancel btn btn-secondary" type="button" data-action="confirm-setup-prompt" data-confirm-value="false">Annuler</button>',
    );
  });

  it('choice form: one delegated button per escaped option', () => {
    const markup = answerFormView({
      ...TEXT_FORM,
      kind: 'choice',
      control: { kind: 'choice', options: [{ label: 'Back"end', value: 'back"end' }] },
    }).toString();

    expect(markup).toContain(
      '<div class="setup-form-choices" role="group"><button class="setup-form-choice btn btn-secondary" type="button" data-action="choose-setup-option" data-choice-value="back&quot;end">Back&quot;end</button></div>',
    );
  });

  it('multi-select form: checkboxes named value, checked ones kept, and a submit', () => {
    const markup = answerFormView({
      ...TEXT_FORM,
      kind: 'multiSelect',
      control: {
        kind: 'multiSelect',
        options: [
          { label: 'SOLID', value: 'solid', checked: true },
          { label: 'Testing', value: 'testing', checked: false },
        ],
        submitLabel: 'Valider',
      },
    }).toString();

    expect(markup).toContain(
      '<label class="setup-form-option"><input class="setup-form-checkbox" type="checkbox" name="value" value="solid" checked> SOLID</label>',
    );
    expect(markup).toContain(
      '<label class="setup-form-option"><input class="setup-form-checkbox" type="checkbox" name="value" value="testing"> Testing</label>',
    );
    expect(markup).toContain('type="submit">Valider</button>');
  });

  it('avatar form slot: empty markup without a form', () => {
    expect(avatarFormView(null).toString()).toBe('');
    expect(avatarFormView(TEXT_FORM).toString()).toContain('class="setup-form"');
  });

  it('plain text: escaped', () => {
    expect(plainTextView('// ÉTAT — <IDLE>').toString()).toBe('// ÉTAT — &lt;IDLE&gt;');
  });
});
