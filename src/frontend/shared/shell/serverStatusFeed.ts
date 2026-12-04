import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';

export type ServerVersion = {
  readonly current: string;
  readonly latest: string | null;
  readonly updateAvailable: boolean;
};

/** Outcome of each `/api/status` poll: `pending` before the first answer. */
export type ServerStatusReport =
  | { readonly kind: 'pending' }
  | { readonly kind: 'reachable'; readonly version: ServerVersion }
  | { readonly kind: 'unreachable' };

/** Shell-internal port: the health pill and the connection footer follow each status poll. */
export type ServerStatusFeed = ReadableValue<ServerStatusReport>;
