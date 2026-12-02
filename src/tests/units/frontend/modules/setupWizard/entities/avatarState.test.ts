import {
  avatarStateOf,
  shouldUseAvatar,
} from '@/frontend/modules/setupWizard/entities/avatarState.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { InstructionsEventBuilder } from '@/tests/builders/frontend/instructionsEvent.builder.js';
import { ResumeEventBuilder } from '@/tests/builders/frontend/resumeEvent.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { WarningEventBuilder } from '@/tests/builders/frontend/warningEvent.builder.js';

describe('avatarStateOf', () => {
  it('is idle before any event', () => {
    expect(avatarStateOf([])).toBe('idle');
  });

  it.each([
    ['working', new StepEventBuilder().build()],
    ['working', new WarningEventBuilder().build()],
    ['working', new StepEventBuilder().warned().build()],
    ['success', new StepEventBuilder().succeeded().build()],
    ['success', new StepEventBuilder().skipped().build()],
    ['error', new StepEventBuilder().blocked('Ajoutez un remote git').build()],
    ['listening', new AwaitingInputEventBuilder().build()],
    ['celebrating', new DoneEventBuilder().build()],
  ])('is %s after the matching event', (state, event) => {
    expect(avatarStateOf([event])).toBe(state);
  });

  it('keeps the previous state across events it does not react to', () => {
    const events = [
      new StepEventBuilder().blocked('Ajoutez un remote git').build(),
      new InstructionsEventBuilder().build(),
      new ResumeEventBuilder().build(),
    ];

    expect(avatarStateOf(events)).toBe('error');
    expect(avatarStateOf([new ResumeEventBuilder().build()])).toBe('idle');
  });
});

describe('shouldUseAvatar', () => {
  it('needs a canvas and motion allowed', () => {
    expect(shouldUseAvatar({ canvasSupported: true, reducedMotion: false })).toBe(true);
    expect(shouldUseAvatar({ canvasSupported: true, reducedMotion: true })).toBe(false);
    expect(shouldUseAvatar({ canvasSupported: false, reducedMotion: false })).toBe(false);
  });
});
