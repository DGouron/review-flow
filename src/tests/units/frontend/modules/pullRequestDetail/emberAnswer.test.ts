import { describe, expect, it } from 'vitest';

import { EmberAnswerHttpGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/emberAnswer.http.gateway.js';
import { EmberContextPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberContext.presenter.js';
import { emberSummaryView } from '@/frontend/modules/pullRequestDetail/interface-adapters/views/emberChat.view.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import type { EmberProgress } from '@/frontend/modules/pullRequestDetail/usecases/askEmber.usecase.js';
import { AskEmberUseCase } from '@/frontend/modules/pullRequestDetail/usecases/askEmber.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { FakeTextStreamClient } from '@/tests/stubs/frontend/pullRequestDetail.stub.js';

async function ask(stream: FakeTextStreamClient) {
  const progress: EmberProgress[] = [];
  const outcome = await new AskEmberUseCase(new EmberAnswerHttpGateway(stream)).execute({
    question: 'Why?',
    onProgress: (step) => progress.push(step),
  });
  return { progress, outcome };
}

describe('asking Ember', () => {
  it('reads events split across chunks and ignores what is not an event', async () => {
    const stream = new FakeTextStreamClient().answer([
      'data: {"type":"chu',
      'nk","text":"Hi"}\n\nretry: 10\ndata: not json\ndata: {"no":"type"}\n',
      'data: {"type":"chunk","text":7}\ndata: {"type":"done"}\ndata: {"type":"status","state":1}\n',
      'data: {"type":"chunk","text":"!"}',
    ]);

    const { progress, outcome } = await ask(stream);

    expect(progress.filter((step) => step.kind === 'answer')).toEqual([
      { kind: 'answer', text: 'Hi' },
      { kind: 'answer', text: 'Hi' },
      { kind: 'answer', text: 'Hi!' },
    ]);
    expect(progress.at(-1)).toEqual({ kind: 'announce', text: 'Hi!' });
    expect(outcome).toEqual({ errored: false });
  });

  it('announces Ember as unavailable when the answer has no body', async () => {
    const { progress, outcome } = await ask(new FakeTextStreamClient().answer(null));

    expect(progress).toEqual([
      { kind: 'avatar', state: 'error' },
      { kind: 'announce', text: null },
      { kind: 'retry', visible: true },
    ]);
    expect(outcome).toEqual({ errored: true });
  });

  it('turns the avatar to error and keeps the retry visible after an error event', async () => {
    const { progress } = await ask(
      new FakeTextStreamClient().answerEvents([
        { type: 'error' },
        { type: 'status', state: 'idle' },
      ]),
    );

    expect(progress).toEqual([
      { kind: 'avatar', state: 'error' },
      { kind: 'announce', text: null },
      { kind: 'retry', visible: true },
      { kind: 'avatar', state: 'idle' },
      { kind: 'retry', visible: true },
    ]);
  });

  it('lets an unreachable server reject', async () => {
    await expect(ask(new FakeTextStreamClient().fail())).rejects.toThrow('Failed to fetch');
  });
});

describe('Ember context card', () => {
  const presenter = new EmberContextPresenter(
    new DictionaryTranslator('en', [pullRequestDetailTranslations]),
  );

  it('falls back to the last path segment of a project unknown to the repositories', () => {
    const context = presenter.present({
      selection: null,
      projectPath: '/repos/web-app/',
      repositories: [new RepositoryBuilder().build()],
      config: new ProjectConfigBuilder().withEngine('openai', null).build(),
    });

    expect(context.title).toBe('Context — web-app');
    expect(context.engine).toBe('OpenAI / sonnet-4');
    expect(context.suggestions).toEqual([
      'Which pull requests have waited the longest?',
      'Why does this pull request need so many follow-ups?',
      "Summarize the team's week",
    ]);
  });

  it('summarises the pull request with its scope emphasised, or without scope', () => {
    const row = new PullRequestRowBuilder().build();
    const selection = { projectPath: null, row, pageRowIds: [], trackedMergeRequest: null };
    const withScope = presenter.present({
      selection,
      projectPath: null,
      repositories: [],
      config: null,
    });
    const withoutScope = presenter.present({
      selection: { ...selection, row: new PullRequestRowBuilder().withoutScope().build() },
      projectPath: null,
      repositories: [],
      config: null,
    });

    expect(withScope.engine).toBe('Anthropic / sonnet-4');
    expect(emberSummaryView(withScope.summary).toString()).toBe(
      'add login · <strong>api</strong>.',
    );
    expect(emberSummaryView(withoutScope.summary).toString()).toBe('add login.');
    expect(withScope.suggestions).toEqual(['Prod risks?', 'Summarize threads']);
  });

  it('keeps the question untouched without a selected pull request', () => {
    expect(presenter.contextualQuestion('Why?', null)).toBe('Why?');
  });
});
