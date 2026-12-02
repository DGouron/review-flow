export type EventStreamHandlers = {
  onMessage(data: string): void;
  /** The server ended the stream or it failed; never called after the consumer closed it. */
  onClosed(): void;
};

export interface EventStreamConnection {
  close(): void;
}

/** Port used by `*.realtime.gateway.ts` for Server-Sent Events: raw `data` strings out, gateways validate. */
export interface EventStreamClient {
  open(url: string, handlers: EventStreamHandlers): EventStreamConnection;
}
