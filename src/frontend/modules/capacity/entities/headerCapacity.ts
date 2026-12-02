/** Reviews running across all projects and the parallel capacity (`/api/overview` `headerCapacity`). */
export type CapacityLoad = {
  readonly running: number;
  readonly total: number;
};

export const INITIAL_CAPACITY_LOAD: CapacityLoad = { running: 0, total: 2 };

export type ActiveJob = {
  readonly id: string;
  readonly mrNumber: string;
  readonly title: string;
  readonly project: string;
  readonly isQueued: boolean;
};

export type HeaderCapacity = {
  readonly runningCount: number;
  readonly totalCapacity: number;
  readonly queuedCount: number;
  readonly isSaturated: boolean;
};

/** Legacy `buildHeaderCapacityViewModel` with the queued count of the active reviews. */
export function headerCapacity(load: CapacityLoad, jobs: readonly ActiveJob[]): HeaderCapacity {
  return {
    runningCount: load.running,
    totalCapacity: load.total,
    queuedCount: jobs.filter((job) => job.isQueued).length,
    isSaturated: load.total > 0 && load.running >= load.total,
  };
}

export function workloadChanged(previous: HeaderCapacity, next: HeaderCapacity): boolean {
  return previous.runningCount !== next.runningCount || previous.queuedCount !== next.queuedCount;
}
