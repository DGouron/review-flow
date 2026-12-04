export type Cancel = () => void;

/** Time source for polling, delays and elapsed time; tests drive it with a manual clock. */
export interface Scheduler {
  now(): number;
  every(intervalMilliseconds: number, task: () => void): Cancel;
  after(delayMilliseconds: number, task: () => void): Cancel;
}

export class BrowserScheduler implements Scheduler {
  now(): number {
    return Date.now();
  }

  every(intervalMilliseconds: number, task: () => void): Cancel {
    const handle = globalThis.setInterval(task, intervalMilliseconds);
    return () => globalThis.clearInterval(handle);
  }

  after(delayMilliseconds: number, task: () => void): Cancel {
    const handle = globalThis.setTimeout(task, delayMilliseconds);
    return () => globalThis.clearTimeout(handle);
  }
}
