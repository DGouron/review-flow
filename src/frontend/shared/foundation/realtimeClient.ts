export type RealtimeMessage = {
  readonly type: string;
  readonly [field: string]: unknown;
};

export type RealtimeConnectionState = 'connecting' | 'open' | 'closed';

export type Unsubscribe = () => void;

/** Port used by `*.realtime.gateway.ts`: one shared connection, messages routed by `type`. */
export interface RealtimeClient {
  connect(): void;
  subscribe(type: string, listener: (message: RealtimeMessage) => void): Unsubscribe;
  onConnectionChange(listener: (state: RealtimeConnectionState) => void): Unsubscribe;
}
