export type MonitoringHeaderViewModel = {
  readonly title: string;
  readonly subtitle: string;
  readonly refreshLabel: string;
};

export type MetricCellViewModel = {
  readonly label: string;
  readonly value: string;
  readonly title: string | null;
  readonly className: string;
};

export type GaugeViewModel = {
  readonly label: string;
  readonly detail: string;
  readonly fillClassName: string;
  readonly widthPercent: number;
};

export type ServerCardViewModel = {
  readonly title: string;
  readonly statusClassName: string;
  readonly dotClassName: string;
  readonly statusLabel: string;
  readonly cells: readonly MetricCellViewModel[];
};

export type ProcessCardViewModel = {
  readonly title: string;
  readonly pidLabel: string;
  readonly heapGauge: GaugeViewModel;
  readonly residentMemoryLabel: string;
  readonly residentMemory: string;
  readonly cpuLabel: string;
  readonly cpu: string;
};

export type HostCardViewModel = {
  readonly title: string;
  readonly ramGauge: GaugeViewModel;
  readonly loadAverage: MetricCellViewModel;
};

export type SessionRowViewModel = {
  readonly worktree: string;
  readonly duration: string;
  readonly processes: string;
  readonly memory: string;
  readonly cpu: string;
};

export type SessionTableViewModel =
  | { readonly kind: 'empty'; readonly message: string }
  | {
      readonly kind: 'rows';
      readonly headers: readonly string[];
      readonly rows: readonly SessionRowViewModel[];
    };

export type SessionsViewModel = {
  readonly ariaLabel: string;
  readonly title: string;
  readonly isLive: boolean;
  readonly concurrencyLabel: string | null;
  readonly notice: string | null;
  readonly table: SessionTableViewModel;
};

export type MonitoringSectionViewModel =
  | { readonly kind: 'status'; readonly message: string }
  | {
      readonly kind: 'snapshot';
      readonly offlineMessage: string | null;
      readonly server: ServerCardViewModel;
      readonly process: ProcessCardViewModel;
      readonly host: HostCardViewModel;
      readonly sessions: SessionsViewModel;
    };
