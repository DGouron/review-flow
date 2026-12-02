import type { WorktreePoolViewModel } from '@/frontend/modules/worktrees/interface-adapters/viewModels/worktreePool.viewModel.js';
import { worktreePoolView } from '@/frontend/modules/worktrees/interface-adapters/views/worktreePool.view.js';

const POOL: WorktreePoolViewModel = {
  kind: 'pool',
  header: {
    title: 'Worktrees',
    subtitle: 'One copy per review',
    sweepLabel: 'Sweep now',
    sweepClassName: 'view-header-button is-primary',
    purgeLabel: 'Purge old reports',
    purgeClassName: 'view-header-button',
  },
  counters: [{ metric: 'active', label: 'Active', value: '1' }],
  table: {
    kind: 'rows',
    headers: ['Pull request'],
    rows: [
      {
        status: 'active',
        mergeRequestLabel: '!42',
        subject: 'Record the <session>',
        subjectClassName: 'worktree-subject',
        statusClassName: 'wt-status is-active mono',
        statusLabel: 'Active',
        size: '744.8 MB',
        writeAge: '30 min ago',
        path: '/srv/worktrees/gitlab-acme-api-42',
        shortPath: '…/gitlab-acme-api-42',
      },
    ],
  },
  sweepStrip: {
    ariaLabel: 'Sweep now',
    facts: [{ label: 'Report retention', value: '14 days' }],
    healthyLabel: 'No worktree in error',
  },
  degraded: null,
};

describe('worktreePoolView', () => {
  it('puts the sweep and the purge next to the view title', () => {
    const markup = worktreePoolView(POOL).toString();

    expect(markup.startsWith('<div class="view-header">')).toBe(true);
    expect(markup).toContain('<h2 id="i18n-view-worktrees">Worktrees</h2>');
    expect(markup).toContain(
      '<button type="button" class="view-header-button is-primary" data-action="sweep"><span class="worktree-sweep-label">Sweep now</span></button>',
    );
    expect(markup).toContain(
      '<button type="button" class="view-header-button" data-action="purge-reports">Purge old reports</button>',
    );
  });

  it('tags the counters so a changed value can be highlighted', () => {
    expect(worktreePoolView(POOL).toString()).toContain(
      '<div class="wt-counter"><div class="wt-counter-label">Active</div><div class="wt-counter-value mono worktree-metric-value" data-metric="active">1</div></div>',
    );
  });

  it('renders one escaped row per worktree, the full path on hover', () => {
    const markup = worktreePoolView(POOL).toString();

    expect(markup).toContain('<tr class="worktree-row" data-status="active">');
    expect(markup).toContain('Record the &lt;session&gt;');
    expect(markup).toContain(
      '<td class="mono wt-muted" title="/srv/worktrees/gitlab-acme-api-42">…/gitlab-acme-api-42</td>',
    );
    expect(markup).toContain('<th scope="col">Pull request</th>');
  });

  it('shows the healthy fact in the sweep strip', () => {
    const markup = worktreePoolView(POOL).toString();

    expect(markup).toContain('<div class="wt-sweep-strip" aria-label="Sweep now">');
    expect(markup).toContain(
      '<span class="wt-fact"><span class="wt-muted">Report retention</span> 14 days</span>',
    );
    expect(markup).toContain(
      '<span class="dot dot-ok" aria-hidden="true"></span>No worktree in error',
    );
  });

  it('lists the degraded worktrees with a forced cleanup carrying their identity', () => {
    const markup = worktreePoolView({
      ...POOL,
      table: { kind: 'empty', message: 'No worktree on disk.' },
      sweepStrip: { ...POOL.sweepStrip, healthyLabel: null },
      degraded: {
        title: '1 worktree(s) in error',
        worktrees: [
          {
            headline: '#42 · Lock',
            recommendedAction: 'Cleanup',
            cleanupLabel: 'Force the cleanup',
            cleanupClassName: 'btn',
            platform: 'gitlab',
            projectPath: 'acme/api',
            mrNumber: '42',
          },
        ],
      },
    }).toString();

    expect(markup).toContain(
      '<section class="wt-table-card"><div class="queue-empty">No worktree on disk.</div></section>',
    );
    expect(markup).not.toContain('dot-ok');
    expect(markup).toContain('<section class="card degraded" aria-label="1 worktree(s) in error">');
    expect(markup).toContain(
      '<button type="button" class="btn" data-action="force-cleanup" data-platform="gitlab" data-project-path="acme/api" data-mr-number="42">Force the cleanup</button>',
    );
  });

  it('renders the loading error alone', () => {
    expect(worktreePoolView({ kind: 'error', message: 'Loading error' }).toString()).toBe(
      '<div class="card queue-empty">Loading error</div>',
    );
  });
});
