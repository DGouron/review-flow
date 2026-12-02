/** Reads a streamed response body chunk by chunk; `null` once the body ended. */
export interface TextChunkReader {
  read(): Promise<string | null>;
}

/** `chunks` is `null` when the response came without a body. */
export type TextStreamResponse = {
  readonly status: number;
  readonly chunks: TextChunkReader | null;
};

/**
 * Port for endpoints that stream their answer (Server-Sent Events over a POST): JSON in, text
 * chunks out as they arrive, where the foundation `HttpClient` waits for the whole body.
 * Rejects when the server cannot be reached; gateways parse the chunks.
 */
export interface TextStreamClient {
  post(path: string, body: unknown): Promise<TextStreamResponse>;
}
