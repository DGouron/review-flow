import {
  bannersOf,
  firstResumeOf,
  isRunComplete,
  pendingPromptOf,
  stepProgressOf,
  stepToAnnounce,
} from '@/frontend/modules/setupWizard/entities/setupProgress.js';
import { STEP_IDS } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { InstructionsEventBuilder } from '@/tests/builders/frontend/instructionsEvent.builder.js';
import { ResumeEventBuilder } from '@/tests/builders/frontend/resumeEvent.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { WarningEventBuilder } from '@/tests/builders/frontend/warningEvent.builder.js';

describe('stepProgressOf', () => {
  it('lists the 10 steps in order, pending, with their position', () => {
    const rows = stepProgressOf([]);

    expect(rows.map((row) => row.id)).toEqual([...STEP_IDS]);
    expect(rows.every((row) => row.status === 'pending' && row.total === 10)).toBe(true);
    expect(rows[4]).toEqual({
      id: 'add-project',
      status: 'pending',
      message: null,
      remediation: null,
      position: 5,
      total: 10,
    });
  });

  it('keeps the latest event of each step, its message and remediation', () => {
    const rows = stepProgressOf([
      new StepEventBuilder().withStep('pipeline').build(),
      new StepEventBuilder()
        .withStep('pipeline')
        .blocked('Ajoutez un remote git')
        .withMessage('Aucun remote git')
        .build(),
    ]);

    expect(rows[5]).toMatchObject({
      status: 'blocked',
      message: 'Aucun remote git',
      remediation: 'Ajoutez un remote git',
    });
  });

  it('shows the prompt as the message of an awaiting step', () => {
    const rows = stepProgressOf([
      new AwaitingInputEventBuilder().withStep('add-project').withPrompt('Chemin ?').build(),
    ]);

    expect(rows[4]).toMatchObject({ status: 'awaiting_input', message: 'Chemin ?' });
  });

  it('never turns a banner event into a row', () => {
    const rows = stepProgressOf([new ResumeEventBuilder().build(), new DoneEventBuilder().build()]);

    expect(rows).toHaveLength(10);
    expect(rows.every((row) => row.status === 'pending')).toBe(true);
  });
});

describe('banners and run markers', () => {
  const resume = new ResumeEventBuilder().at('add-project', 5).build();
  const warning = new WarningEventBuilder().build();
  const instructions = new InstructionsEventBuilder().build();
  const events = [
    instructions,
    new StepEventBuilder().build(),
    resume,
    warning,
    new ResumeEventBuilder().at('pipeline', 6).build(),
  ];

  it('lists the banner events in arrival order', () => {
    expect(bannersOf(events).map((banner) => banner.step)).toEqual([
      'instructions',
      'resume',
      'warning',
      'resume',
    ]);
  });

  it('finds the first resume event', () => {
    expect(firstResumeOf(events)).toEqual(resume);
    expect(firstResumeOf([])).toBeNull();
  });

  it('is complete once the done event arrived', () => {
    expect(isRunComplete(events)).toBe(false);
    expect(isRunComplete([...events, new DoneEventBuilder().build()])).toBe(true);
  });
});

describe('pendingPromptOf', () => {
  it('answers the prompt only while it is the latest event', () => {
    const prompt = new AwaitingInputEventBuilder().build();

    expect(pendingPromptOf([new StepEventBuilder().build(), prompt])).toEqual(prompt);
    expect(pendingPromptOf([prompt, new StepEventBuilder().succeeded().build()])).toBeNull();
    expect(pendingPromptOf([])).toBeNull();
  });
});

describe('stepToAnnounce', () => {
  it('prefers the step in progress', () => {
    const rows = stepProgressOf([
      new StepEventBuilder().withStep('daemon').succeeded().build(),
      new StepEventBuilder().withStep('dependencies').build(),
    ]);

    expect(stepToAnnounce(rows)?.id).toBe('dependencies');
  });

  it('falls back on the last step that left pending, or nothing', () => {
    const rows = stepProgressOf([
      new StepEventBuilder().withStep('daemon').succeeded().build(),
      new StepEventBuilder().withStep('dependencies').succeeded().build(),
    ]);

    expect(stepToAnnounce(rows)?.id).toBe('daemon');
    expect(stepToAnnounce(stepProgressOf([]))).toBeNull();
  });
});
