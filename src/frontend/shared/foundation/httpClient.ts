export type HttpResponse = {
  readonly status: number;
  readonly ok: boolean;
  readonly body: unknown;
};

export type HttpSendMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Port used by `*.http.gateway.ts`: JSON in, `{ status, ok, body }` out; gateways validate `body`. */
export interface HttpClient {
  get(path: string): Promise<HttpResponse>;
  send(method: HttpSendMethod, path: string, body: unknown): Promise<HttpResponse>;
}
