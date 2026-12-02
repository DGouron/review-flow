import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';

function stepsSession(): SetupWizardSession {
  return new SetupWizardSession({ canvasSupported: false, reducedMotion: false });
}

describe('SetupWizardSession', () => {
  it('starts without run, events, disconnection or feedback', () => {
    expect(stepsSession().snapshot()).toEqual({
      display: 'steps',
      reducedMotion: false,
      run: null,
      events: [],
      prompt: null,
      disconnected: false,
      relaunchRequested: false,
      answerFeedback: null,
    });
  });

  it('displays the avatar when a canvas is available and motion allowed', () => {
    const session = new SetupWizardSession({ canvasSupported: true, reducedMotion: false });

    expect(session.snapshot().display).toBe('avatar');
  });

  it('offers the pending prompt to an owned run only', () => {
    const prompt = new AwaitingInputEventBuilder().build();
    const owned = stepsSession();
    const observed = stepsSession();
    owned.attach({ runId: 'run-1', ownership: 'owner' });
    observed.attach({ runId: 'run-1', ownership: 'observer' });

    owned.receive(prompt);
    observed.receive(prompt);

    expect(owned.snapshot().prompt).toEqual(prompt);
    expect(observed.snapshot().prompt).toBeNull();
  });

  it('clears the answer feedback on the next event or polled progress', () => {
    const session = stepsSession();
    session.recordAnswerFailure('refused', ['/home/u/api']);
    const feedback = session.snapshot().answerFeedback;

    session.receive(new StepEventBuilder().build());
    const afterEvent = session.snapshot().answerFeedback;
    session.recordAnswerFailure('unreachable', []);
    session.showPersistedProgress([new StepEventBuilder().succeeded().build()]);

    expect(feedback).toEqual({ failure: 'refused', draft: ['/home/u/api'] });
    expect(afterEvent).toBeNull();
    expect(session.snapshot().answerFeedback).toBeNull();
  });

  it('displays the persisted progress but judges completion on the streamed events', () => {
    const session = stepsSession();
    const persisted = [new StepEventBuilder().succeeded().build()];
    session.receive(new StepEventBuilder().build());

    session.showPersistedProgress(persisted);
    const completeBeforeDone = session.isComplete();
    session.receive(new DoneEventBuilder().build());

    expect(completeBeforeDone).toBe(false);
    expect(session.isComplete()).toBe(true);
  });

  it('remembers the disconnection and the relaunch request', () => {
    const session = stepsSession();

    session.markDisconnected();
    session.requestRelaunch();

    expect(session.snapshot()).toMatchObject({ disconnected: true, relaunchRequested: true });
  });

  it('redirects 3 s after completion, at once when motion is reduced', () => {
    const reduced = new SetupWizardSession({ canvasSupported: true, reducedMotion: true });

    expect(stepsSession().redirectDelayMilliseconds()).toBe(3000);
    expect(reduced.redirectDelayMilliseconds()).toBe(0);
  });
});
