import {
  budgetTileView,
  tokenUsageTileView,
} from '@/frontend/modules/economics/interface-adapters/views/economics.view.js';

describe('tokenUsageTileView', () => {
  it('renders the summary rows, providers marked as such', () => {
    const markup = tokenUsageTileView({
      kind: 'summary',
      header: 'Token usage',
      totalCost: '$4.20',
      meta: '3 sessions this month · 1.5m tokens',
      providers: [{ name: 'Anthropic', count: '1.5m tokens', cost: '$4.20', share: '100%' }],
      jobTypes: [{ name: 'Review', count: '2', cost: '$3.00', share: null }],
      median: 'Median pull request: $1.40',
      models: [{ name: 'sonnet-4', count: '3', cost: '$4.20', share: '100%' }],
    }).toString();

    expect(markup).toContain('<span class="token-usage-cost">$4.20</span>');
    expect(markup).toContain('<div class="token-usage-models token-usage-providers">');
    expect(markup).toContain('<div class="token-usage-model-row token-usage-provider-row">');
    expect(markup).toContain('<div class="token-usage-meta">Median pull request: $1.40</div>');
    expect(markup.match(/token-usage-model-share/g)).toHaveLength(2);
  });

  it('renders the empty month and the loading failure', () => {
    expect(
      tokenUsageTileView({ kind: 'empty', header: 'Token usage', message: 'Nothing' }).toString(),
    ).toContain('<div class="token-usage-tile token-usage-tile--empty">');
    expect(tokenUsageTileView({ kind: 'failed', message: 'Unable' }).toString()).toBe(
      '<div class="empty-state">Unable</div>',
    );
  });
});

describe('budgetTileView', () => {
  it('renders the gauge and the exceeded badge', () => {
    const markup = budgetTileView({
      kind: 'status',
      exceededBadge: 'Budget exceeded',
      consumed: '$212.40',
      limit: '$200.00',
      percent: '106.20%',
      gaugeClassName: 'budget-gauge-fill budget-gauge-fill--exceeded',
      gaugeStyle: 'width: 100%',
      remaining: 'Remaining: $0.00',
    }).toString();

    expect(markup).toContain(
      '<span class="budget-tile-badge budget-tile-badge--exceeded">Budget exceeded</span>',
    );
    expect(markup).toContain(
      '<div class="budget-gauge-fill budget-gauge-fill--exceeded" style="width: 100%"></div>',
    );
    expect(markup).toContain('<div class="budget-tile-remaining">Remaining: $0.00</div>');
  });

  it('renders the loading failure', () => {
    expect(budgetTileView({ kind: 'failed', message: 'Loading error' }).toString()).toBe(
      '<div class="empty-state">Loading error</div>',
    );
  });
});
