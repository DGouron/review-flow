import { ServerLanguageHttpGateway } from '@/frontend/modules/stats/interface-adapters/gateways/serverLanguage.http.gateway.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';

function gatewayAnswering(answer: () => Response) {
  const urls: string[] = [];
  const gateway = new ServerLanguageHttpGateway(
    new FetchHttpClient(async (url) => {
      urls.push(url);
      return answer();
    }),
  );
  return { urls, gateway };
}

describe('ServerLanguageHttpGateway', () => {
  it('reads the language of the server settings', async () => {
    const { urls, gateway } = gatewayAnswering(() =>
      Response.json({ language: 'fr', model: 'opus' }),
    );

    expect(await gateway.fetchLanguage()).toBe('fr');
    expect(urls).toEqual(['/api/settings']);
  });

  it('answers no language when the server sets an unknown one or none', async () => {
    expect(
      await gatewayAnswering(() => Response.json({ language: 'de' })).gateway.fetchLanguage(),
    ).toBeNull();
    expect(
      await gatewayAnswering(() => Response.json({ language: 3 })).gateway.fetchLanguage(),
    ).toBeNull();
    expect(await gatewayAnswering(() => Response.json({})).gateway.fetchLanguage()).toBeNull();
    expect(await gatewayAnswering(() => new Response('oops')).gateway.fetchLanguage()).toBeNull();
  });

  it('rejects when the server cannot be reached', async () => {
    const { gateway } = gatewayAnswering(() => {
      throw new TypeError('Failed to fetch');
    });

    await expect(gateway.fetchLanguage()).rejects.toThrow('Failed to fetch');
  });
});
