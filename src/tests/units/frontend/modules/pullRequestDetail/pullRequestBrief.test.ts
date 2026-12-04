import { describe, expect, it } from 'vitest';

import { PullRequestBriefHttpGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/pullRequestBrief.http.gateway.js';
import { PullRequestBriefPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestBrief.presenter.js';
import { briefView } from '@/frontend/modules/pullRequestDetail/interface-adapters/views/pullRequestDetail.view.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { PullRequestBriefPayloadBuilder } from '@/tests/builders/frontend/pullRequestBriefPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

const BRIEF_URL = '/api/mr-tracking/brief';

async function explain(server: FakeHttpServer, language: Language = 'en') {
  const translator = new DictionaryTranslator(language, [pullRequestDetailTranslations]);
  const gateway = new PullRequestBriefHttpGateway(server.httpClient(), new ManualScheduler());
  const brief = await gateway.requestBrief({
    projectPath: '/repos/api',
    mrNumber: 42,
    refresh: true,
  });
  return new PullRequestBriefPresenter(translator).present({
    brief,
    engine: { provider: 'openai', model: 'gpt-5' },
  });
}

describe('explaining a pull request', () => {
  it('renders the five sections, the areas and the engine, sized in French', async () => {
    const server = new FakeHttpServer().answerJson(
      'POST',
      BRIEF_URL,
      new PullRequestBriefPayloadBuilder().build(),
    );

    const view = await explain(server, 'fr');
    const markup = briefView(view).toString();

    expect(view).toMatchObject({ kind: 'ready', engine: 'OpenAI / gpt-5', areas: ['auth', 'api'] });
    expect(view.kind === 'ready' ? view.size : '').toBe('+1 200 / −30 · 7 fichiers');
    expect(markup).toContain('<span class="brief-engine mono">OpenAI / gpt-5</span>');
    expect(markup).toContain('<span class="chip chip-mono">auth</span>');
    expect(markup).toContain('data-action="brief-dig"');
  });

  it('keeps a brief whose areas are missing or not a list of texts', async () => {
    const withoutAreas = await explain(
      new FakeHttpServer().answerJson(
        'POST',
        BRIEF_URL,
        new PullRequestBriefPayloadBuilder().withoutAreas().build(),
      ),
    );
    const oddAreas = await explain(
      new FakeHttpServer().answerJson(
        'POST',
        BRIEF_URL,
        new PullRequestBriefPayloadBuilder().withAreas([1, 2]).build(),
      ),
    );

    expect(withoutAreas).toMatchObject({ kind: 'ready', areas: [] });
    expect(oddAreas).toMatchObject({ kind: 'ready', areas: [] });
  });

  it('rejects an incomplete brief instead of rendering half of it', async () => {
    const view = await explain(
      new FakeHttpServer().answerJson(
        'POST',
        BRIEF_URL,
        new PullRequestBriefPayloadBuilder().withBlankWhat().build(),
      ),
    );

    expect(view).toEqual({
      kind: 'error',
      message: 'The brief came back incomplete.',
      detail: null,
      retryLabel: 'Try again',
    });
  });

  it('words a failed generation with the server message, any other status and no answer', async () => {
    const failed = await explain(
      new FakeHttpServer().answerJson('POST', BRIEF_URL, { error: 'model down' }, 502),
    );
    const unexpected = await explain(new FakeHttpServer().answerJson('POST', BRIEF_URL, {}, 500));
    const unreachable = await explain(new FakeHttpServer());

    expect(failed).toMatchObject({
      message: 'The brief could not be written.',
      detail: 'model down',
    });
    expect(unexpected).toMatchObject({
      message: 'Something went wrong while writing the brief.',
      detail: null,
    });
    expect(unreachable).toMatchObject({ message: 'The server did not answer.' });
  });

  it('offers the explain button at rest and a skeleton while loading', () => {
    const presenter = new PullRequestBriefPresenter(
      new DictionaryTranslator('en', [pullRequestDetailTranslations]),
    );

    const idle = briefView(
      presenter.present({
        brief: { status: 'idle' },
        engine: { provider: 'anthropic', model: 'sonnet-4' },
      }),
    );
    const loading = briefView(
      presenter.present({
        brief: { status: 'loading' },
        engine: { provider: 'anthropic', model: 'sonnet-4' },
      }),
    );

    expect(idle.toString()).toContain('data-action="explain"');
    expect(idle.toString()).toContain('What it does, the problem it solves');
    expect(loading.toString()).toContain('aria-busy="true"');
  });
});
