import type {
  HttpClient,
  HttpResponse,
  HttpSendMethod,
} from '@/frontend/shared/foundation/httpClient.js';

export type FetchFunction = (url: string, init?: RequestInit) => Promise<Response>;

function parseBody(text: string): unknown {
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class FetchHttpClient implements HttpClient {
  constructor(private readonly fetchFunction: FetchFunction) {}

  async get(path: string): Promise<HttpResponse> {
    return this.request(path, { method: 'GET' });
  }

  async send(method: HttpSendMethod, path: string, body: unknown): Promise<HttpResponse> {
    if (body === null) return this.request(path, { method });
    return this.request(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  private async request(path: string, init: RequestInit): Promise<HttpResponse> {
    const response = await this.fetchFunction(path, init);
    const body = parseBody(await response.text());
    return { status: response.status, ok: response.ok, body };
  }
}
