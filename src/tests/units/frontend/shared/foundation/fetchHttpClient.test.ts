import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';

type RecordedRequest = {
  url: string;
  method: string;
  body: string | null;
  contentType: string | null;
};

function fakeFetch(response: () => Response): {
  fetch: FetchFunction;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const fetch: FetchFunction = async (url, init) => {
    const headers = new Headers(init?.headers);
    requests.push({
      url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? init.body : null,
      contentType: headers.get('Content-Type'),
    });
    return response();
  };
  return { fetch, requests };
}

const unreachableFetch: FetchFunction = async () => {
  throw new TypeError('Failed to fetch');
};

describe('FetchHttpClient', () => {
  it('gets and parses a json body', async () => {
    const { fetch, requests } = fakeFetch(() => Response.json({ version: '4.0.1' }));

    const response = await new FetchHttpClient(fetch).get('/api/status');

    expect(response).toEqual({ status: 200, ok: true, body: { version: '4.0.1' } });
    expect(requests).toEqual([
      { url: '/api/status', method: 'GET', body: null, contentType: null },
    ]);
  });

  it('answers http errors without throwing', async () => {
    const { fetch } = fakeFetch(() => Response.json({ error: 'down' }, { status: 503 }));

    const response = await new FetchHttpClient(fetch).get('/health');

    expect(response).toEqual({ status: 503, ok: false, body: { error: 'down' } });
  });

  it('sends a json body with the given method', async () => {
    const { fetch, requests } = fakeFetch(() => new Response(null, { status: 204 }));

    const response = await new FetchHttpClient(fetch).send('POST', '/api/projects', {
      path: '/repo',
    });

    expect(response).toEqual({ status: 204, ok: true, body: null });
    expect(requests).toEqual([
      {
        url: '/api/projects',
        method: 'POST',
        body: '{"path":"/repo"}',
        contentType: 'application/json',
      },
    ]);
  });

  it('sends no body when there is nothing to send', async () => {
    const { fetch, requests } = fakeFetch(() => new Response(null, { status: 204 }));

    await new FetchHttpClient(fetch).send('DELETE', '/api/projects/1', null);

    expect(requests[0]).toEqual({
      url: '/api/projects/1',
      method: 'DELETE',
      body: null,
      contentType: null,
    });
  });

  it('keeps a non-json body as text', async () => {
    const { fetch } = fakeFetch(() => new Response('Internal error', { status: 500 }));

    const response = await new FetchHttpClient(fetch).get('/api/status');

    expect(response.body).toBe('Internal error');
  });

  it('rejects on network failure', async () => {
    await expect(new FetchHttpClient(unreachableFetch).get('/api/status')).rejects.toThrow(
      'Failed to fetch',
    );
  });
});
