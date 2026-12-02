import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { RecordSetupEventUseCase } from '@/frontend/modules/setupWizard/usecases/recordSetupEvent.usecase.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import { StubSetupCompletionGateway } from '@/tests/stubs/frontend/setupWizard.stub.js';

function recordEvents(reducedMotion = false) {
  const session = new SetupWizardSession({ canvasSupported: false, reducedMotion });
  const completion = new StubSetupCompletionGateway();
  const clock = new ManualScheduler();
  const recordSetupEvent = new RecordSetupEventUseCase(session, completion, clock);
  return { session, completion, clock, recordSetupEvent };
}

describe('RecordSetupEventUseCase', () => {
  it('keeps the run going until the done event', () => {
    const { session, completion, recordSetupEvent } = recordEvents();
    const event = new StepEventBuilder().build();

    const progress = recordSetupEvent.execute(event);

    expect(progress).toEqual({ kind: 'running' });
    expect(session.snapshot().events).toEqual([event]);
    expect(completion.announcements).toEqual([]);
  });

  it('announces the completion with its time and the redirect delay', () => {
    const { completion, clock, recordSetupEvent } = recordEvents();

    const progress = recordSetupEvent.execute(new DoneEventBuilder().build());

    expect(progress).toEqual({ kind: 'completed', redirectDelayMilliseconds: 3000 });
    expect(completion.announcements).toEqual([clock.now()]);
  });

  it('redirects at once when motion is reduced', () => {
    const { recordSetupEvent } = recordEvents(true);

    expect(recordSetupEvent.execute(new DoneEventBuilder().build())).toEqual({
      kind: 'completed',
      redirectDelayMilliseconds: 0,
    });
  });
});
