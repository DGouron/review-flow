export type ServerStatusViewModel = {
  readonly tone: 'loading' | 'ok' | 'warning' | 'error';
  readonly headline: string;
  readonly details: readonly string[];
  readonly refreshLabel: string;
};
