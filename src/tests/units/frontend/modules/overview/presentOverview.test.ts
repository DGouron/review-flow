import type { Overview } from '@/frontend/modules/overview/entities/overview.js';
import { OverviewPresenter } from '@/frontend/modules/overview/interface-adapters/presenters/overview.presenter.js';
import { overviewTranslations } from '@/frontend/modules/overview/overview.translations.js';
import { LoadOverviewUseCase } from '@/frontend/modules/overview/usecases/loadOverview.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { OverviewBuilder } from '@/tests/builders/frontend/overview.builder.js';
import { StubOverviewGateway } from '@/tests/stubs/frontend/overview.stub.js';

async function presentedOverview(answer: Overview | Error, language: Language = 'en') {
  const overview = await new LoadOverviewUseCase(new StubOverviewGateway(answer)).execute();
  const presenter = new OverviewPresenter(
    new DictionaryTranslator(language, [overviewTranslations]),
  );
  return overview === null ? null : presenter.present(overview);
}

describe('present the overview', () => {
  it('words the three panels and their rows', async () => {
    const viewModel = await presentedOverview(
      new OverviewBuilder().withActiveReview().withProjectCard().withRecentReview().build(),
    );

    expect(viewModel?.active).toEqual({
      title: 'Active reviews',
      emptyMessage: null,
      items: [
        {
          jobId: 'gitlab:api:12',
          projectName: 'api',
          mrHref: 'https://gitlab.example.com/api/-/merge_requests/12',
          mrLabel: 'MR #12',
          elapsedLabel: '2m 5s',
        },
      ],
    });
    expect(viewModel?.projects.items[0]).toEqual({
      projectPath: '/repos/api',
      projectName: 'api',
      platform: 'gitlab',
      countLabel: '12 reviews',
      readyRateLabel: 'Ready 75%',
      sparkline: { viewBox: '0 0 96 28', points: '2.0,26.0 94.0,2.0' },
      externalLink: null,
    });
    expect(viewModel?.recent.items[0]).toEqual({
      filename: 'review-7.md',
      projectName: 'web',
      mrLabel: 'PR #7',
      title: 'Add rate limiting',
    });
  });

  it('speaks French', async () => {
    const viewModel = await presentedOverview(
      new OverviewBuilder().withProjectCard().build(),
      'fr',
    );

    expect(viewModel?.projects.title).toBe('Projets');
    expect(viewModel?.projects.items[0].readyRateLabel).toBe('Prêtes 75%');
  });

  it('shows the empty message of a panel without items', async () => {
    const viewModel = await presentedOverview(new OverviewBuilder().build());

    expect(viewModel?.active).toEqual({
      title: 'Active reviews',
      items: [],
      emptyMessage: 'Aucune review en cours',
    });
  });

  it('draws a flat sparkline for one point and none without points', async () => {
    const viewModel = await presentedOverview(
      new OverviewBuilder()
        .withProjectCard({ sparklinePoints: [3] })
        .withProjectCard({ sparklinePoints: [] })
        .build(),
    );

    expect(viewModel?.projects.items[0].sparkline?.points).toBe('2.0,26.0');
    expect(viewModel?.projects.items[1].sparkline).toBeNull();
  });

  it('links the project documentation only through a safe http(s) url', async () => {
    const viewModel = await presentedOverview(
      new OverviewBuilder()
        .withProjectCard({ externalLink: 'https://docs.example.com/api' })
        .withProjectCard({ externalLink: 'javascript:alert(1)' })
        .withProjectCard({ externalLink: '' })
        .build(),
    );

    expect(viewModel?.projects.items.map((card) => card.externalLink)).toEqual([
      { href: 'https://docs.example.com/api', label: 'Open the project documentation' },
      null,
      null,
    ]);
  });

  it('neutralizes an unsafe merge request url', async () => {
    const viewModel = await presentedOverview(
      new OverviewBuilder().withActiveReview('javascript:alert(1)').build(),
    );

    expect(viewModel?.active.items[0].mrHref).toBe('#');
  });

  it('keeps the current overview when the server cannot be reached', async () => {
    expect(await presentedOverview(new Error('Failed to fetch'))).toBeNull();
  });
});
