import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';

type ScheduledTask = {
  dueAt: number;
  readonly intervalMilliseconds: number | null;
  readonly task: () => void;
};

/** Deterministic clock: time only moves when the test calls `advanceBy`. */
export class ManualScheduler implements Scheduler {
  private currentTime: number;
  private readonly tasks = new Set<ScheduledTask>();

  constructor(startTime = Date.parse('2026-12-02T10:00:00.000Z')) {
    this.currentTime = startTime;
  }

  now(): number {
    return this.currentTime;
  }

  every(intervalMilliseconds: number, task: () => void): Cancel {
    return this.schedule({
      dueAt: this.currentTime + intervalMilliseconds,
      intervalMilliseconds,
      task,
    });
  }

  after(delayMilliseconds: number, task: () => void): Cancel {
    return this.schedule({
      dueAt: this.currentTime + delayMilliseconds,
      intervalMilliseconds: null,
      task,
    });
  }

  pendingTaskCount(): number {
    return this.tasks.size;
  }

  advanceBy(milliseconds: number): void {
    const targetTime = this.currentTime + milliseconds;
    let next = this.nextDueTask(targetTime);
    while (next) {
      this.currentTime = next.dueAt;
      if (next.intervalMilliseconds === null) this.tasks.delete(next);
      else next.dueAt += next.intervalMilliseconds;
      next.task();
      next = this.nextDueTask(targetTime);
    }
    this.currentTime = targetTime;
  }

  private schedule(scheduledTask: ScheduledTask): Cancel {
    this.tasks.add(scheduledTask);
    return () => this.tasks.delete(scheduledTask);
  }

  private nextDueTask(targetTime: number): ScheduledTask | null {
    let earliest: ScheduledTask | null = null;
    for (const scheduledTask of this.tasks) {
      if (scheduledTask.dueAt > targetTime) continue;
      if (!earliest || scheduledTask.dueAt < earliest.dueAt) earliest = scheduledTask;
    }
    return earliest;
  }
}
