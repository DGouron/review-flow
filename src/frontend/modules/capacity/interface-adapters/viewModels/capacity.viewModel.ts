export type CapacityBadgeViewModel = {
  readonly className: string;
  readonly title: string;
  readonly runningCount: number;
  readonly totalCapacity: number;
  readonly queuedCount: number;
};

export type CapacityPopoverItemViewModel = {
  readonly reference: string;
  readonly project: string;
  readonly title: string;
};

export type CapacityPopoverViewModel = {
  readonly title: string;
  readonly items: readonly CapacityPopoverItemViewModel[];
  /** Shown instead of the items when no review runs. */
  readonly idleLabel: string | null;
  readonly summary: string;
};
