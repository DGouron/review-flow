import type { EventSourceLike } from '@/frontend/shared/foundation/eventSourceStreamClient.js';
import { EventSourceStreamClient } from '@/frontend/shared/foundation/eventSourceStreamClient.js';

type SourceListener = (event: { readonly data?: unknown }) => void;

class StubEventSource implements EventSourceLike {
  closeCount = 0;
  private readonly listeners = new Map<string, SourceListener[]>();

  constructor(readonly url: string) {}

  addEventListener(type: string, listener: SourceListener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close(): void {
    this.closeCount += 1;
  }

  fire(type: string, data?: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) listener({ data });
  }
}

function openedStream() {
  const sources: StubEventSource[] = [];
  const client = new EventSourceStreamClient((url) => {
    const source = new StubEventSource(url);
    sources.push(source);
    return source;
  });
  const received: string[] = [];
  let closedCount = 0;
  const connection = client.open('/api/setup/events?runId=run-1', {
    onMessage: (data) => received.push(data),
    onClosed: () => {
      closedCount += 1;
    },
  });
  return { sources, received, connection, closedCount: () => closedCount };
}

describe('EventSourceStreamClient', () => {
  it('opens one event source on the url and forwards every message payload', () => {
    const { sources, received } = openedStream();

    sources[0].fire('message', '{"step":"dependencies"}');
    sources[0].fire('message', '{"step":"daemon"}');

    expect(sources.map((source) => source.url)).toEqual(['/api/setup/events?runId=run-1']);
    expect(received).toEqual(['{"step":"dependencies"}', '{"step":"daemon"}']);
  });

  it('closes the source for good on the end event and reports it once', () => {
    const { sources, received, closedCount } = openedStream();

    sources[0].fire('end', '{"code":0}');
    sources[0].fire('error');
    sources[0].fire('message', '{"step":"daemon"}');

    expect(sources[0].closeCount).toBe(1);
    expect(closedCount()).toBe(1);
    expect(received).toEqual([]);
  });

  it('closes the source on an error instead of letting the browser reconnect', () => {
    const { sources, closedCount } = openedStream();

    sources[0].fire('error');

    expect(sources[0].closeCount).toBe(1);
    expect(closedCount()).toBe(1);
  });

  it('closes silently when the consumer closes the connection', () => {
    const { sources, received, connection, closedCount } = openedStream();

    connection.close();
    connection.close();
    sources[0].fire('message', '{"step":"daemon"}');

    expect(sources[0].closeCount).toBe(1);
    expect(closedCount()).toBe(0);
    expect(received).toEqual([]);
  });
});
