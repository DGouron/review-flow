import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import type {
  TextChunkReader,
  TextStreamClient,
  TextStreamResponse,
} from '@/frontend/shared/stream/textStream.js';

class DecodedChunkReader implements TextChunkReader {
  private readonly decoder = new TextDecoder();

  constructor(private readonly reader: ReadableStreamDefaultReader<Uint8Array>) {}

  async read(): Promise<string | null> {
    const { done, value } = await this.reader.read();
    if (done) return null;
    return this.decoder.decode(value, { stream: true });
  }
}

/** `fetch` adapter of `TextStreamClient`: posts JSON and decodes the body as UTF-8 while it streams. */
export class FetchTextStreamClient implements TextStreamClient {
  constructor(private readonly fetchFunction: FetchFunction) {}

  async post(path: string, body: unknown): Promise<TextStreamResponse> {
    const response = await this.fetchFunction(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const stream = response.body;
    return {
      status: response.status,
      chunks: stream === null ? null : new DecodedChunkReader(stream.getReader()),
    };
  }
}
