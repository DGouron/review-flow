import type {
  EventStreamClient,
  EventStreamConnection,
  EventStreamHandlers,
} from '@/frontend/shared/foundation/eventStream.js';

/** The part of the browser `EventSource` this adapter relies on. */
export type EventSourceLike = {
  addEventListener(type: string, listener: (event: { readonly data?: unknown }) => void): void;
  close(): void;
};

export type EventSourceFactory = (url: string) => EventSourceLike;

/**
 * Same lifecycle as the legacy setup stream: closed for good on the server `end` event
 * or on the first error, so the browser never reconnects on its own.
 */
export class EventSourceStreamClient implements EventStreamClient {
  constructor(private readonly createEventSource: EventSourceFactory) {}

  open(url: string, handlers: EventStreamHandlers): EventStreamConnection {
    const source = this.createEventSource(url);
    let closed = false;
    const close = (): boolean => {
      if (closed) return false;
      closed = true;
      source.close();
      return true;
    };
    const closeOnServerSide = (): void => {
      if (close()) handlers.onClosed();
    };
    source.addEventListener('message', (event) => {
      if (!closed) handlers.onMessage(String(event.data));
    });
    source.addEventListener('end', closeOnServerSide);
    source.addEventListener('error', closeOnServerSide);
    return { close: () => void close() };
  }
}
