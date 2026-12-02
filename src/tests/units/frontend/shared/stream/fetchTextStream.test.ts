import { describe, expect, it } from 'vitest';

import { FetchTextStreamClient } from '@/frontend/shared/stream/fetchTextStream.js';

type RecordedFetch = { url: string; init: RequestInit | undefined };

function streamOf(parts: readonly Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(part);
      controller.close();
    },
  });
}

describe('FetchTextStreamClient', () => {
  it('posts JSON and decodes the body chunk by chunk, multi-byte characters included', async () => {
    const recorded: RecordedFetch[] = [];
    const bytes = new TextEncoder().encode('data: é\n');
    const client = new FetchTextStreamClient(async (url, init) => {
      recorded.push({ url, init });
      return new Response(streamOf([bytes.slice(0, 7), bytes.slice(7)]), { status: 200 });
    });

    const response = await client.post('/api/ember/ask', { question: 'Why?' });
    const chunks: string[] = [];
    for (let chunk = await response.chunks?.read(); chunk; chunk = await response.chunks?.read()) {
      chunks.push(chunk);
    }

    expect(recorded[0].url).toBe('/api/ember/ask');
    expect(recorded[0].init).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"question":"Why?"}',
    });
    expect(response.status).toBe(200);
    expect(chunks.join('')).toBe('data: é\n');
    expect(await response.chunks?.read()).toBeNull();
  });

  it('answers without chunks when the response has no body', async () => {
    const client = new FetchTextStreamClient(async () => new Response(null, { status: 204 }));

    expect(await client.post('/api/ember/ask', {})).toEqual({ status: 204, chunks: null });
  });
});
