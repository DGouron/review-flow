import type {
  EventStreamClient,
  EventStreamConnection,
  EventStreamHandlers,
} from '@/frontend/shared/foundation/eventStream.js';

/** In-memory SSE stream: the test pushes server messages and ends or breaks the stream. */
export class FakeEventStreamClient implements EventStreamClient {
  readonly openedUrls: string[] = [];
  closed = false;
  private handlers: EventStreamHandlers | null = null;

  open(url: string, handlers: EventStreamHandlers): EventStreamConnection {
    this.openedUrls.push(url);
    this.handlers = handlers;
    this.closed = false;
    return {
      close: () => {
        this.closed = true;
      },
    };
  }

  sendData(data: string): void {
    if (!this.closed) this.handlers?.onMessage(data);
  }

  send(event: unknown): void {
    this.sendData(JSON.stringify(event));
  }

  dropConnection(): void {
    if (this.closed) return;
    this.closed = true;
    this.handlers?.onClosed();
  }
}
