import type { OverviewViewModel } from '@/frontend/modules/overview/interface-adapters/viewModels/overview.viewModel.js';
import { overviewView } from '@/frontend/modules/overview/interface-adapters/views/overview.view.js';

const CARD = {
  projectPath: '/repos/api',
  projectName: 'api',
  platform: 'gitlab',
  countLabel: '12 reviews',
  readyRateLabel: 'Ready 75%',
  sparkline: { viewBox: '0 0 96 28', points: '2.0,26.0 94.0,2.0' },
  externalLink: { href: 'https://docs.example.com/', label: 'Open the project documentation' },
};

function viewModel(overrides: Partial<OverviewViewModel> = {}): OverviewViewModel {
  return {
    active: {
      title: 'Active reviews',
      emptyMessage: null,
      items: [
        {
          jobId: 'gitlab:api:12',
          projectName: 'api',
          mrHref: 'https://gitlab.example.com/mr/12',
          mrLabel: 'MR #12',
          elapsedLabel: '2m 5s',
        },
      ],
    },
    projects: { title: 'Projects', emptyMessage: null, items: [CARD] },
    recent: { title: 'Recent reviews', items: [], emptyMessage: 'Aucune review récente' },
    ...overrides,
  };
}

describe('overviewView', () => {
  it('renders an active review row linking the merge request in a new tab', () => {
    const markup = overviewView(viewModel()).toString();

    expect(markup).toContain('<li class="overview-active-row" data-job-id="gitlab:api:12">');
    expect(markup).toContain(
      '<a class="overview-active-mr" href="https://gitlab.example.com/mr/12" target="_blank" rel="noopener">MR #12</a>',
    );
  });

  it('renders a project card the controller opens, with its sparkline and docs link', () => {
    const markup = overviewView(viewModel()).toString();

    expect(markup).toContain(
      '<button type="button" class="overview-project-card" data-action="open-project-card" data-project-path="/repos/api">',
    );
    expect(markup).toContain('points="2.0,26.0 94.0,2.0"');
    expect(markup).toContain(
      'href="https://docs.example.com/" target="_blank" rel="noopener noreferrer" aria-label="Open the project documentation" data-action="open-project-docs">↗</a>',
    );
  });

  it('renders the empty message instead of the list of an empty panel', () => {
    const markup = overviewView(viewModel()).toString();

    expect(markup).toContain('<div class="overview-empty">Aucune review récente</div>');
    expect(markup).not.toContain('overview-recent-list');
  });

  it('renders a card without sparkline nor docs link', () => {
    const markup = overviewView(
      viewModel({
        projects: {
          title: 'Projects',
          emptyMessage: null,
          items: [{ ...CARD, sparkline: null, externalLink: null }],
        },
      }),
    ).toString();

    expect(markup).not.toContain('<svg');
    expect(markup).not.toContain('project-card__external');
  });
});
