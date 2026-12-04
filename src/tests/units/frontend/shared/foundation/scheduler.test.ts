import { BrowserScheduler } from '@/frontend/shared/foundation/scheduler.js';

describe('BrowserScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the current time in milliseconds', () => {
    expect(new BrowserScheduler().now()).toBe(Date.parse('2026-12-02T10:00:00.000Z'));
  });

  it('repeats a task at every interval until cancelled', () => {
    const scheduler = new BrowserScheduler();
    let runs = 0;
    const cancel = scheduler.every(5000, () => (runs += 1));

    vi.advanceTimersByTime(15000);
    cancel();
    vi.advanceTimersByTime(15000);

    expect(runs).toBe(3);
  });

  it('runs a delayed task once', () => {
    const scheduler = new BrowserScheduler();
    let runs = 0;
    scheduler.after(3000, () => (runs += 1));

    vi.advanceTimersByTime(10000);

    expect(runs).toBe(1);
  });

  it('never runs a delayed task cancelled before its delay', () => {
    const scheduler = new BrowserScheduler();
    let runs = 0;
    const cancel = scheduler.after(3000, () => (runs += 1));

    cancel();
    vi.advanceTimersByTime(10000);

    expect(runs).toBe(0);
  });
});
