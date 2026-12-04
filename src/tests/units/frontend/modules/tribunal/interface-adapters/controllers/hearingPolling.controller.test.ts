import { describe, expect, it } from 'vitest';

import { HearingPollingController } from '@/frontend/modules/tribunal/interface-adapters/controllers/hearingPolling.controller.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

class ScriptedRefresh {
  calls = 0;
  answers: Array<boolean | Error> = [];
  private release: (() => void) | null = null;
  holding = false;

  readonly refresh = async (): Promise<boolean> => {
    this.calls += 1;
    if (this.holding) await new Promise<void>((resolve) => (this.release = resolve));
    const answer = this.answers.shift() ?? true;
    if (answer instanceof Error) throw answer;
    return answer;
  };

  finish(): void {
    this.holding = false;
    this.release?.();
  }
}

describe('hearing polling', () => {
  it('refreshes at once, then every 4 s', async () => {
    const scheduler = new ManualScheduler();
    const script = new ScriptedRefresh();
    const polling = new HearingPollingController(scheduler, script.refresh);

    polling.start();
    await flushPendingWork();
    scheduler.advanceBy(4000);
    await flushPendingWork();
    scheduler.advanceBy(4000);
    await flushPendingWork();

    expect(script.calls).toBe(3);
    expect(polling.isRunning()).toBe(true);
  });

  it('ignores a second start while running', async () => {
    const scheduler = new ManualScheduler();
    const script = new ScriptedRefresh();
    const polling = new HearingPollingController(scheduler, script.refresh);

    polling.start();
    polling.start();
    await flushPendingWork();

    expect(script.calls).toBe(1);
    expect(scheduler.pendingTaskCount()).toBe(1);
  });

  it('stops when a refresh answers false, until started again', async () => {
    const scheduler = new ManualScheduler();
    const script = new ScriptedRefresh();
    script.answers = [false];
    const polling = new HearingPollingController(scheduler, script.refresh);

    polling.start();
    await flushPendingWork();
    scheduler.advanceBy(8000);
    expect(polling.isRunning()).toBe(false);
    expect(script.calls).toBe(1);

    polling.start();
    await flushPendingWork();
    expect(script.calls).toBe(2);
  });

  it('keeps polling after a refresh that throws', async () => {
    const scheduler = new ManualScheduler();
    const script = new ScriptedRefresh();
    script.answers = [new Error('network down')];
    const polling = new HearingPollingController(scheduler, script.refresh);

    polling.start();
    await flushPendingWork();
    scheduler.advanceBy(4000);
    await flushPendingWork();

    expect(script.calls).toBe(2);
  });

  it('never overlaps two refreshes', async () => {
    const scheduler = new ManualScheduler();
    const script = new ScriptedRefresh();
    script.holding = true;
    const polling = new HearingPollingController(scheduler, script.refresh);

    polling.start();
    scheduler.advanceBy(8000);
    await flushPendingWork();
    expect(script.calls).toBe(1);

    script.finish();
    await flushPendingWork();
    scheduler.advanceBy(4000);
    await flushPendingWork();
    expect(script.calls).toBe(2);
  });

  it('stops on demand', () => {
    const scheduler = new ManualScheduler();
    const polling = new HearingPollingController(scheduler, new ScriptedRefresh().refresh);

    polling.start();
    polling.stop();
    polling.stop();

    expect(scheduler.pendingTaskCount()).toBe(0);
    expect(polling.isRunning()).toBe(false);
  });
});
