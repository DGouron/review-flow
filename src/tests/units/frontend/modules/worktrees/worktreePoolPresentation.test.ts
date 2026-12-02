import type { WorktreePool } from '@/frontend/modules/worktrees/entities/worktreePool.js';
import type { WorktreePoolScreen } from '@/frontend/modules/worktrees/entities/worktreePoolScreen.js';
import { WorktreePoolPresenter } from '@/frontend/modules/worktrees/interface-adapters/presenters/worktreePool.presenter.js';
import type { WorktreePoolViewModel } from '@/frontend/modules/worktrees/interface-adapters/viewModels/worktreePool.viewModel.js';
import { LoadWorktreePoolUseCase } from '@/frontend/modules/worktrees/usecases/loadWorktreePool.usecase.js';
import { worktreesTranslations } from '@/frontend/modules/worktrees/worktrees.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';
import { StubWorktreePoolGateway } from '@/tests/stubs/frontend/worktreePool.stub.js';

const NOW = Date.parse('2026-12-02T10:00:00.000Z');

const IDLE_SCREEN: Omit<WorktreePoolScreen, 'pool'> = {
  nowMilliseconds: NOW,
  reviewTitles: [],
  sweep: 'idle',
  purgeArmed: false,
  refusedCleanups: [],
};

async function presentedPool(
  pool: WorktreePool,
  screen: Partial<WorktreePoolScreen> = {},
  language: Language = 'en',
) {
  const gateway = new StubWorktreePoolGateway();
  gateway.pool = pool;
  const loaded = await new LoadWorktreePoolUseCase(gateway).execute();
  const presenter = new WorktreePoolPresenter(
    new DictionaryTranslator(language, [worktreesTranslations]),
  );
  return poolOf(presenter.present({ ...IDLE_SCREEN, pool: loaded, ...screen }));
}

function poolOf(viewModel: WorktreePoolViewModel) {
  if (viewModel.kind !== 'pool') throw new Error(`expected a pool, got ${viewModel.kind}`);
  return viewModel;
}

describe('worktree pool presentation', () => {
  it('shows the five counters with the disk space', async () => {
    const viewModel = await presentedPool(new WorktreePoolBuilder().build());

    expect(viewModel.counters).toEqual([
      { metric: 'total', label: 'Total', value: '2' },
      { metric: 'active', label: 'Active', value: '1' },
      { metric: 'idle', label: 'Idle', value: '1' },
      { metric: 'stale', label: 'Stale', value: '0' },
      { metric: 'disk', label: 'Disk space', value: '744.8 MB' },
    ]);
  });

  it('lists every worktree with its merge request, status, size, write age and short path', async () => {
    const viewModel = await presentedPool(new WorktreePoolBuilder().build(), {}, 'fr');

    expect(viewModel.table).toEqual({
      kind: 'rows',
      headers: ['PR', 'État', 'Taille', 'Dernière écriture', 'Chemin'],
      rows: [
        {
          status: 'active',
          mergeRequestLabel: '!42',
          subject: 'acme/api',
          subjectClassName: 'worktree-subject tone-none',
          statusClassName: 'wt-status is-active mono',
          statusLabel: 'Actif',
          size: '744.8 MB',
          writeAge: 'il y a 30 min',
          path: '/srv/reviewflow/worktrees/gitlab-acme-api-42',
          shortPath: '…/gitlab-acme-api-42',
        },
        expect.objectContaining({ size: '—', writeAge: 'il y a 3 j', statusLabel: 'Inactif' }),
      ],
    });
  });

  it('prefixes GitHub pull requests with # and names rows after their review', async () => {
    const pool = new WorktreePoolBuilder()
      .withGroups([
        {
          platform: 'github',
          projectPath: 'acme/app',
          worktrees: [
            { mrNumber: 7, path: 'app-7', ageSeconds: 7200, sizeBytes: 10, status: 'stale' },
          ],
        },
      ])
      .build();

    const viewModel = await presentedPool(pool, {
      reviewTitles: [{ projectPath: 'acme/app', mrNumber: 7, title: 'fix: flaky login' }],
    });

    expect(viewModel.table).toMatchObject({
      rows: [
        {
          mergeRequestLabel: '#7',
          subject: 'Flaky login',
          subjectClassName: 'worktree-subject',
          writeAge: '2 h ago',
          shortPath: 'app-7',
        },
      ],
    });
  });

  it('says the pool is empty', async () => {
    const viewModel = await presentedPool(new WorktreePoolBuilder().empty().build());

    expect(viewModel.table).toEqual({
      kind: 'empty',
      message: 'No worktree on disk. The next review creates one.',
    });
  });

  it('counts down to the next sweep, reads imminent once due, and the raw value when unreadable', async () => {
    const counting = await presentedPool(
      new WorktreePoolBuilder().withNextSweepAt('2026-12-02T12:05:00.000Z').build(),
    );
    const due = await presentedPool(
      new WorktreePoolBuilder().withNextSweepAt('2026-12-02T09:59:00.000Z').build(),
    );
    const unreadable = await presentedPool(
      new WorktreePoolBuilder().withNextSweepAt('soon').build(),
    );

    expect(counting.sweepStrip.facts[1]).toEqual({ label: 'Next sweep', value: 'in 2 h 05 min' });
    expect(due.sweepStrip.facts[1].value).toBe('imminent');
    expect(unreadable.sweepStrip.facts[1].value).toBe('soon');
  });

  it('reads the last sweep, the retention and the healthy state', async () => {
    const viewModel = await presentedPool(new WorktreePoolBuilder().build());
    const neverSwept = await presentedPool(
      new WorktreePoolBuilder().withNeverSwept().build(),
      {},
      'fr',
    );
    const localDate = new Date('2026-12-02T06:00:00.000Z').toLocaleString();

    expect(viewModel.sweepStrip).toEqual({
      ariaLabel: 'Sweep now',
      facts: [
        { label: 'Last sweep', value: `${localDate} · 3 removed · 0 failed` },
        { label: 'Next sweep', value: 'in 2 h 05 min' },
        { label: 'Report retention', value: '14 days' },
      ],
      healthyLabel: 'No worktree in error',
    });
    expect(neverSwept.sweepStrip.facts[0].value).toBe('Jamais');
  });

  it('lists the degraded worktrees with their forced cleanup, flashing a refused one', async () => {
    const viewModel = await presentedPool(
      new WorktreePoolBuilder().withDegradedWorktree().build(),
      {
        refusedCleanups: ['gitlab:acme/api:42'],
      },
    );

    expect(viewModel.sweepStrip.healthyLabel).toBeNull();
    expect(viewModel.degraded).toEqual({
      title: '1 worktree(s) in error',
      worktrees: [
        {
          headline: '#42 · Lock git orphelin depuis 3h',
          recommendedAction: 'Cleanup forcé recommandé',
          cleanupLabel: 'Force the cleanup',
          cleanupClassName: 'btn worktree-cleanup-failed',
          platform: 'gitlab',
          projectPath: 'acme/api',
          mrNumber: '42',
        },
      ],
    });
  });

  it('words the sweep and purge buttons after their state', async () => {
    const pool = new WorktreePoolBuilder().build();

    const idle = await presentedPool(pool);
    const running = await presentedPool(pool, { sweep: 'running', purgeArmed: true }, 'fr');
    const conflict = await presentedPool(pool, { sweep: 'conflict' });
    const failed = await presentedPool(pool, { sweep: 'failed' });

    expect(idle.header).toEqual({
      title: 'Worktrees',
      subtitle: 'One copy of the repository per running review, on the server',
      sweepLabel: 'Sweep now',
      sweepClassName: 'view-header-button is-primary',
      purgeLabel: 'Purge old reports',
      purgeClassName: 'view-header-button',
    });
    expect(running.header).toMatchObject({
      sweepLabel: 'Nettoyage…',
      sweepClassName: 'view-header-button is-primary worktree-sweep-pending',
      purgeLabel: 'Confirmer la purge',
      purgeClassName: 'view-header-button is-armed',
    });
    expect(conflict.header.sweepClassName).toContain('worktree-sweep-conflict');
    expect(failed.header.sweepClassName).toContain('worktree-sweep-error');
  });

  it('reads as a loading error before any pool', () => {
    const presenter = new WorktreePoolPresenter(
      new DictionaryTranslator('fr', [worktreesTranslations]),
    );

    expect(presenter.present({ ...IDLE_SCREEN, pool: null })).toEqual({
      kind: 'error',
      message: 'Erreur de chargement',
    });
  });

  it('words the purge outcome as a toast', () => {
    const presenter = new WorktreePoolPresenter(
      new DictionaryTranslator('en', [worktreesTranslations]),
    );

    expect(presenter.presentPurgeOutcome({ kind: 'purged', deletedCount: 3 })).toEqual({
      message: '3 report(s) deleted',
      tone: 'success',
    });
    expect(presenter.presentPurgeOutcome({ kind: 'failed' })).toEqual({
      message: 'The purge failed',
      tone: 'error',
    });
  });
});
