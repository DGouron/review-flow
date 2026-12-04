import { economicsTranslations } from '@/frontend/modules/economics/economics.translations.js';
import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import { TokenUsagePresenter } from '@/frontend/modules/economics/interface-adapters/presenters/tokenUsage.presenter.js';
import { LoadTokenUsageUseCase } from '@/frontend/modules/economics/usecases/loadTokenUsage.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { TokenUsageSummaryBuilder } from '@/tests/builders/frontend/tokenUsageSummary.builder.js';
import { StubTokenUsageGateway } from '@/tests/stubs/frontend/economics.stub.js';

const MID_DECEMBER = Date.parse('2026-12-15T23:30:00.000-05:00');

async function shownTokenUsage(answer: TokenUsageSummary | Error, language: Language = 'en') {
  const gateway = new StubTokenUsageGateway(answer);
  const summary = await new LoadTokenUsageUseCase(gateway).execute({
    projectPath: '/repos/api',
    nowMilliseconds: MID_DECEMBER,
  });
  const presenter = new TokenUsagePresenter(
    new DictionaryTranslator(language, [economicsTranslations]),
  );
  return { gateway, viewModel: presenter.present(summary) };
}

describe('show the token usage of the month', () => {
  it('asks for the usage since the first day of the month, in UTC', async () => {
    const { gateway } = await shownTokenUsage(new TokenUsageSummaryBuilder().build());

    expect(gateway.requests).toEqual(['/repos/api since 2026-12-01T00:00:00.000Z']);
  });

  it('words the total, the providers, the review split, the median and the models', async () => {
    const { viewModel } = await shownTokenUsage(new TokenUsageSummaryBuilder().build());

    expect(viewModel).toEqual({
      kind: 'summary',
      header: 'Token usage',
      totalCost: '$4.20',
      meta: '3 sessions this month · 1.5m tokens',
      providers: [{ name: 'Anthropic', count: '1.5m tokens', cost: '$4.20', share: '100%' }],
      jobTypes: [
        { name: 'Review', count: '2', cost: '$3.00', share: null },
        { name: 'Follow-up', count: '1', cost: '$1.20', share: null },
      ],
      median: 'Median pull request: $1.40',
      models: [{ name: 'sonnet-4', count: '3', cost: '$4.20', share: '100%' }],
    });
  });

  it('speaks French where the legacy tile did', async () => {
    const { viewModel } = await shownTokenUsage(new TokenUsageSummaryBuilder().build(), 'fr');

    expect(viewModel).toMatchObject({
      header: 'Token usage',
      meta: '3 sessions ce mois-ci · 1.5m tokens',
      median: 'PR médiane : $1.40',
    });
  });

  it('leaves out the providers and the median when the server has none', async () => {
    const { viewModel } = await shownTokenUsage(
      new TokenUsageSummaryBuilder().withoutProvidersNorMedian().build(),
    );

    expect(viewModel).toMatchObject({ providers: null, median: null });
  });

  it('says there is nothing to bill on an empty month', async () => {
    const { viewModel } = await shownTokenUsage(new TokenUsageSummaryBuilder().empty().build());

    expect(viewModel).toEqual({
      kind: 'empty',
      header: 'Token usage',
      message: 'No reviews yet — nothing to bill.',
    });
  });

  it('says the usage could not be loaded', async () => {
    const { viewModel } = await shownTokenUsage(new Error('Failed to fetch'));

    expect(viewModel).toEqual({ kind: 'failed', message: 'Unable to load token usage.' });
  });
});
