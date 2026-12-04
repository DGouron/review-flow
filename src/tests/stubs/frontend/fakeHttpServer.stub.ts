import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';

export type RecordedRequest = {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
};

type Responder = () => Response | Promise<Response>;

/** Answers `fetch` by `METHOD url`; an unknown route fails like an unreachable server. */
export class FakeHttpServer {
  readonly requests: RecordedRequest[] = [];
  private readonly routes = new Map<string, Responder>();

  answer(method: string, url: string, responder: Responder): this {
    this.routes.set(`${method} ${url}`, responder);
    return this;
  }

  answerJson(method: string, url: string, body: unknown, status = 200): this {
    return this.answer(method, url, () => Response.json(body, { status }));
  }

  fail(method: string, url: string): this {
    this.routes.delete(`${method} ${url}`);
    return this;
  }

  readonly fetch: FetchFunction = async (url, init) => {
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    this.requests.push({ method, url, body });
    const responder = this.routes.get(`${method} ${url}`);
    if (!responder) throw new TypeError('Failed to fetch');
    return responder();
  };

  httpClient(): FetchHttpClient {
    return new FetchHttpClient(this.fetch);
  }

  countOf(method: string, url: string): number {
    return this.requests.filter((request) => request.method === method && request.url === url)
      .length;
  }
}
