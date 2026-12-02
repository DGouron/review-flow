import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { SetupRunEventsRealtimeGateway } from '@/frontend/modules/setupWizard/interface-adapters/gateways/setupRunEvents.realtime.gateway.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { InstructionsEventBuilder } from '@/tests/builders/frontend/instructionsEvent.builder.js';
import { ResumeEventBuilder } from '@/tests/builders/frontend/resumeEvent.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { WarningEventBuilder } from '@/tests/builders/frontend/warningEvent.builder.js';
import { FakeEventStreamClient } from '@/tests/stubs/frontend/fakeEventStreamClient.stub.js';

function following(runId = 'run-1') {
  const stream = new FakeEventStreamClient();
  const received: SetupRunEvent[] = [];
  let lostCount = 0;
  const stop = new SetupRunEventsRealtimeGateway(stream).follow(runId, {
    onEvent: (event) => received.push(event),
    onStreamLost: () => {
      lostCount += 1;
    },
  });
  return { stream, received, stop, lostCount: () => lostCount };
}

describe('SetupRunEventsRealtimeGateway', () => {
  it('follows the stream of the run, its id encoded', () => {
    const { stream } = following('run 1/2');

    expect(stream.openedUrls).toEqual(['/api/setup/events?runId=run%201%2F2']);
  });

  it('forwards every kind of event the server sends', () => {
    const { stream, received } = following();
    const events: SetupRunEvent[] = [
      new StepEventBuilder().build(),
      new StepEventBuilder().warned().build(),
      new AwaitingInputEventBuilder().asChoice([{ label: 'Backend', value: 'backend' }]).build(),
      new InstructionsEventBuilder().build(),
      new WarningEventBuilder().build(),
      new ResumeEventBuilder().build(),
      new DoneEventBuilder().build(),
    ];

    for (const event of events) stream.send(event);

    expect(received).toEqual(events);
  });

  it('fills the optional fields the server may omit and drops unread ones', () => {
    const { stream, received } = following();

    stream.send({ step: 'daemon', status: 'succeeded' });
    stream.send({ step: 'done', status: 'completed', summary: { project: 'owner/repo' } });
    stream.send({ ...new AwaitingInputEventBuilder().build(), defaultValue: undefined });

    expect(received).toEqual([
      { step: 'daemon', status: 'succeeded', message: null, remediation: null },
      { step: 'done', status: 'completed' },
      new AwaitingInputEventBuilder().build(),
    ]);
  });

  it('skips malformed or unknown messages', () => {
    const { stream, received } = following();

    stream.sendData('not json');
    stream.send({ step: 'not-a-real-step', status: 'weird' });
    stream.send({ step: 'dependencies', status: 'exploded' });

    expect(received).toEqual([]);
  });

  it('reports a lost stream, and closes it when the page stops following', () => {
    const lost = following();
    const stopped = following();

    lost.stream.dropConnection();
    stopped.stop();

    expect(lost.lostCount()).toBe(1);
    expect(stopped.stream.closed).toBe(true);
    expect(stopped.lostCount()).toBe(0);
  });
});
