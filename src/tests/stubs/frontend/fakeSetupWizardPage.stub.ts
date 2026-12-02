import type { SetupWizardPage } from '@/frontend/modules/setupWizard/interface-adapters/controllers/setupWizard.controller.js';
import { FakeStrokeCanvas } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import type { FakeDelegatedEvent } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

export type FakeField = {
  readonly name: string;
  readonly type: string;
  readonly value: string;
  readonly checked: boolean;
};

export function textField(value: string): FakeField {
  return { name: 'value', type: 'text', value, checked: false };
}

export function checkbox(value: string, checked: boolean): FakeField {
  return { name: 'value', type: 'checkbox', value, checked };
}

/** A submitted `<form data-action="answer-setup-prompt">` holding `fields`. */
export function answerFormTarget(fields: readonly FakeField[]): unknown {
  const form = {
    dataset: { action: 'answer-setup-prompt' },
    querySelectorAll: (selector: string) =>
      fields.filter((field) => selector === `[name="${field.name}"]`),
  };
  return { ...form, closest: (selector: string) => (selector === '[data-action]' ? form : null) };
}

export class FakeSetupShell extends FakeViewRoot {
  readonly dataset: { [key: string]: string | undefined } = { boot: 'pending' };
}

/** The regions of `setup.html`, with their initial markup and visibility. */
export class FakeSetupWizardPage implements SetupWizardPage {
  readonly shell = new FakeSetupShell();
  readonly heading = { innerHTML: '// SÉQUENCE DE DÉMARRAGE' };
  readonly banners = { innerHTML: '' };
  readonly disconnectBanner = { hidden: true };
  readonly readOnlyBanner = { innerHTML: '', hidden: true };
  readonly relaunchButton = { hidden: true, disabled: false };
  readonly avatarPanel = { hidden: true };
  readonly avatarCanvas = new FakeStrokeCanvas();
  readonly avatarStatus = { innerHTML: '// ÉTAT — INITIALISATION' };
  readonly avatarForm = { innerHTML: '' };
  readonly steps = { innerHTML: '', hidden: false };
  readonly liveRegion = { innerHTML: '' };

  submitAnswer(fields: readonly FakeField[]): FakeDelegatedEvent {
    return this.shell.dispatch('submit', answerFormTarget(fields));
  }

  stepRow(stepId: string): string {
    const start = this.steps.innerHTML.indexOf(`data-step-id="${stepId}"`);
    if (start === -1) return '';
    const end = this.steps.innerHTML.indexOf('</li>', start);
    return this.steps.innerHTML.slice(start, end);
  }
}
